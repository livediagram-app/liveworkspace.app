import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { readSettings, writeSettings } from '../shared/settings';
import type { ItemView } from '../shared/types';
import { resetChrome } from '../test/setup';
import { AskBox, choicesFor } from './AskBox';
import { NewTab } from './NewTab';
import { addressOf, dayLine, firstName, greetName, greeting, HINT_KEY } from './words';

const mock = (f: unknown) => f as Mock<(...args: unknown[]) => unknown>;
const item: ItemView = {
  id: 'abc123',
  app: 'livediagram',
  title: 'Checkout Flow',
  url: 'https://www.livediagram.app/document/abc123',
  teamId: null,
  updatedAt: 1,
  summary: null,
  editor: null,
  call: null,
};

function answer(values: Record<string, unknown>) {
  mock(chrome.runtime.sendMessage).mockImplementation(async (message: unknown) => {
    const { rpc } = message as { rpc: string };
    return rpc in values
      ? { ok: true, value: values[rpc] }
      : { ok: false, error: { code: 'failed', message: rpc } };
  });
}

// Customise is a lazy chunk, fetched and (under coverage) instrumented at the first press: on a busy runner that took
// longer than the one second a find waits, so the dialog was not there yet. Fetched here once, the press only resolves it.
beforeAll(async () => {
  await import('./Customise');
}, 60_000);
beforeEach(() => {
  resetChrome();
  localStorage.clear();
  globalThis.matchMedia ??= (() => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  })) as unknown as typeof matchMedia;
});
afterEach(cleanup);

describe('words', () => {
  it('greets by the time of day', () => {
    expect(greeting(3)).toBe('Good evening');
    expect(greeting(9)).toBe('Good morning');
    expect(greeting(14)).toBe('Good afternoon');
    expect(greeting(20)).toBe('Good evening');
  });

  it('reads a first name from an email when it looks like one', () => {
    expect(firstName('ada.lovelace@example.com')).toBe('Ada');
    expect(firstName('SAM_r@example.com')).toBe('Sam');
    expect(firstName('x1@example.com')).toBeNull();
    expect(firstName(null)).toBeNull();
    expect(greetName('Thomas McClean', 'liveworkspaceaccount@example.com')).toBe('Thomas');
    expect(greetName('  ', 'ada.l@example.com')).toBe('Ada');
    expect(greetName(null, null)).toBeNull();
  });

  it('says the day', () => {
    expect(dayLine(new Date(2026, 11, 6).getTime(), 'en-GB')).toBe('Sunday 6 December');
    expect(dayLine(new Date(2026, 11, 6).getTime(), 'en-US')).toBe('Sunday December 6');
  });

  it('reads a typed web address', () => {
    expect(addressOf('example.com/a')).toBe('https://example.com/a');
    expect(addressOf('http://x.dev')).toBe('http://x.dev/');
    expect(addressOf('localhost:3000')).toBe('http://localhost:3000/');
    expect(addressOf('checkout flow')).toBeNull();
    expect(addressOf('flow')).toBeNull();
    expect(addressOf('https://')).toBeNull();
  });

  it('lists the box’s rows: an address, matches, the web, then Ask AI; only Ask AI when asking', () => {
    expect(choicesFor('', [item], false)).toEqual([]);
    expect(choicesFor('example.com', [item], false).map((c) => c.kind)).toEqual([
      'go',
      'item',
      'web',
      'ask',
    ]);
    expect(choicesFor('flow', [], false).map((c) => c.kind)).toEqual(['web', 'ask']);
    expect(choicesFor('flow', [item], true).map((c) => c.kind)).toEqual(['ask']);
  });
});

describe('the new tab', () => {
  it('is a plain search box when off, searching with the browser’s engine', async () => {
    render(<NewTab />);
    const box = await screen.findByRole('textbox', { name: 'Search the web' });
    fireEvent.change(box, { target: { value: 'weather' } });
    fireEvent.submit(box.closest('form') as HTMLFormElement);
    expect(mock(chrome.search.query)).toHaveBeenCalledWith({
      text: 'weather',
      disposition: 'CURRENT_TAB',
    });
    expect(screen.queryByText('Jump Back In')).toBeNull();
  });

  it('never leaves the last account’s day on show for the one signed in now', async () => {
    await writeSettings({ newTab: true });
    localStorage.setItem('lw-cache:owner', 'someone-else');
    localStorage.setItem(
      'lw-cache:home:',
      JSON.stringify({ recent: [item], pins: [], live: [], editing: 0 }),
    );
    // Home never answers: what shows is what was kept.
    answer({ session: { signedIn: true, sub: 'me', email: 'ada@example.com', teams: [] } });
    const answered = mock(chrome.runtime.sendMessage).getMockImplementation()!;
    mock(chrome.runtime.sendMessage).mockImplementation((message) =>
      (message as { rpc: string }).rpc === 'home'
        ? new Promise(() => undefined)
        : answered(message),
    );
    render(<NewTab />);
    await screen.findByText(/, Ada/);
    await act(async () => undefined);
    expect(screen.queryByText('Checkout Flow')).toBeNull();
  });

  it('when on, greets the person and fills in their day', async () => {
    await writeSettings({ newTab: true });
    answer({
      session: { signedIn: true, sub: 'me', email: 'ada@example.com', teams: [] },
      home: {
        recent: [item],
        pins: [],
        live: [
          {
            itemId: 'h1',
            app: 'livehuddle',
            title: 'Standup',
            people: 2,
            names: ['Sam'],
            link: 'https://call',
          },
        ],
        editing: 0,
      },
      dueCards: [
        {
          key: 'k',
          app: 'liveplanner',
          itemId: 'p',
          itemTitle: 'Q1 Plan',
          title: 'Fix the email',
          ref: null,
          column: null,
          overdue: true,
          url: 'https://p',
        },
      ],
      inbox: { count: 0, rows: [] },
      preview: null,
      joinCall: null,
    });
    render(<NewTab />);
    expect(await screen.findByText(/^Good \w+, Ada$/)).toBeTruthy();
    expect(await screen.findByText('Checkout Flow')).toBeTruthy();
    expect(await screen.findByText('Fix the email')).toBeTruthy();
    expect(screen.getByText('Overdue')).toBeTruthy();
    // An empty Inbox leaves its panel out.
    await waitFor(() => expect(screen.queryByRole('region', { name: 'Inbox' })).toBeNull());
    expect(screen.getByRole('link', { name: /liveworkspace/ })).toBeTruthy();
    expect(localStorage.getItem(HINT_KEY)).toBe('1');
    fireEvent.click(screen.getByRole('button', { name: 'Join' }));
    expect(mock(chrome.runtime.sendMessage)).toHaveBeenCalledWith({
      rpc: 'joinCall',
      arg: { link: 'https://call' },
    });
  });

  it('moves a card to the Trash through the background, and Undo brings it back', async () => {
    await writeSettings({ newTab: true });
    answer({
      session: { signedIn: true, sub: 'me', email: null, teams: [] },
      home: { recent: [item], pins: [], live: [], editing: 0 },
      dueCards: [],
      inbox: { count: 0, rows: [] },
      preview: null,
      trash: null,
      restore: null,
    });
    render(<NewTab />);
    fireEvent.contextMenu(await screen.findByText('Checkout Flow'), { clientX: 20, clientY: 20 });
    fireEvent.click(screen.getByRole('menuitem', { name: 'Move to Trash' }));
    await act(async () => fireEvent.click(screen.getByRole('menuitem', { name: 'Move to Trash' })));
    expect(mock(chrome.runtime.sendMessage)).toHaveBeenCalledWith({
      rpc: 'trash',
      arg: { id: 'abc123' },
    });
    // Only the menu's own heading still names it.
    expect(screen.getAllByText('Checkout Flow')).toHaveLength(1);
    await act(async () => fireEvent.click(screen.getByRole('menuitem', { name: 'Undo' })));
    expect(mock(chrome.runtime.sendMessage)).toHaveBeenCalledWith({
      rpc: 'restore',
      arg: { id: 'abc123' },
    });
    expect(screen.getAllByText('Checkout Flow')).toHaveLength(2);
  });

  it('searches, and Tab turns the box into a question for AI', async () => {
    await writeSettings({ newTab: true });
    answer({
      session: { signedIn: true, sub: 'me', email: null, teams: [] },
      home: { recent: [], pins: [], live: [], editing: 0 },
      dueCards: [],
      inbox: { count: 0, rows: [] },
      search: [item],
      openAsk: null,
    });
    render(<NewTab />);
    const box = await screen.findByRole('combobox', { name: 'Search or ask' });
    fireEvent.change(box, { target: { value: 'checkout' } });
    expect(await screen.findByText('Checkout Flow', {}, { timeout: 2000 })).toBeTruthy();
    expect(screen.getByText(/Search the web for/)).toBeTruthy();
    fireEvent.keyDown(box, { key: 'Tab' });
    expect(screen.getByRole('combobox', { name: 'Ask AI' })).toBeTruthy();
    // The chip switches back and forth too, and Tab switches with nothing typed.
    fireEvent.click(screen.getByRole('button', { name: /Search instead/ }));
    expect(screen.getByRole('combobox', { name: 'Search or ask' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Ask AI/ }));
    expect(screen.getByRole('combobox', { name: 'Ask AI' })).toBeTruthy();
    // Enter that finishes an input method's word asks nothing yet.
    fireEvent.keyDown(box, { key: 'Enter', isComposing: true });
    expect(mock(chrome.sidePanel.open)).not.toHaveBeenCalled();
    fireEvent.keyDown(box, { key: 'Enter' });
    // The panel opens in the key press itself (Chrome refuses it later), with the question held for it.
    expect(mock(chrome.sidePanel.open)).toHaveBeenCalledWith({ windowId: 5 });
    expect(mock(chrome.storage.session.set)).toHaveBeenCalledWith({
      pendingAsk: expect.objectContaining({ question: 'checkout', windowId: 5 }),
    });
  });

  it('answers a quick Enter by the words typed, never by the rows of the words before', async () => {
    const assign = vi.fn();
    vi.stubGlobal('location', { assign });
    let rows: ItemView[] = [item];
    render(<AskBox team={null} />);
    mock(chrome.runtime.sendMessage).mockImplementation(async () => ({ ok: true, value: rows }));
    const box = screen.getByRole('combobox', { name: 'Search or ask' });
    fireEvent.change(box, { target: { value: 'checkout' } });
    expect(await screen.findByText('Checkout Flow', {}, { timeout: 2000 })).toBeTruthy();
    rows = [{ ...item, id: 'other', title: 'Checkout Plan', url: 'https://x.test/plan' }];
    fireEvent.change(box, { target: { value: 'checkout plan' } });
    fireEvent.keyDown(box, { key: 'Enter' });
    expect(assign).not.toHaveBeenCalled();
    await waitFor(() => expect(assign).toHaveBeenCalledExactlyOnceWith('https://x.test/plan'));
    vi.unstubAllGlobals();
  });

  it('says when the Inbox didn’t load, never that it is clear', async () => {
    await writeSettings({ newTab: true });
    answer({
      session: { signedIn: true, sub: 'me', email: null, teams: [] },
      home: { recent: [], pins: [], live: [], editing: 0 },
      dueCards: [],
    });
    render(<NewTab />);
    expect(await screen.findByText('Your Inbox didn’t load.')).toBeTruthy();
    expect(screen.queryByText('You’re all caught up.')).toBeNull();
    answer({
      session: { signedIn: true, sub: 'me', email: null, teams: [] },
      inbox: { count: 0, rows: [] },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Try Again' }));
    await waitFor(() => expect(screen.queryByText('Your Inbox didn’t load.')).toBeNull());
  });

  it('asks a signed-out person to sign in', async () => {
    await writeSettings({ newTab: true });
    answer({ session: { signedIn: false } });
    render(<NewTab />);
    expect(await screen.findByRole('button', { name: 'Sign In' })).toBeTruthy();
  });

  it('lays out Continue, Pinned and the widgets, each item once', async () => {
    await writeSettings({ newTab: true });
    const opened = { ...item, openedAt: Date.now() - 5 * 60_000 };
    const second = { ...item, id: 'def456', title: 'Roadmap' };
    const pinned = { ...item, id: 'pin1', title: 'Team Wiki', app: 'liveknowledge' as const };
    answer({
      session: { signedIn: true, sub: 'me', email: null, teams: [] },
      home: { recent: [pinned, opened, second], pins: [pinned], live: [], editing: 0 },
      dueCards: [],
      inbox: { count: 0, rows: [] },
      preview: null,
    });
    render(<NewTab />);
    const cont = await screen.findByRole('region', { name: 'Continue' });
    // Continue skips the pinned item; Recent leaves out what Continue shows.
    expect(within(cont).getByRole('heading', { name: 'Checkout Flow' })).toBeTruthy();
    // When the person opened it, not its last change.
    expect(within(cont).getByText(/^Opened 5\s?m/)).toBeTruthy();
    const pins = screen.getByRole('region', { name: 'Pinned' });
    expect(within(pins).getByRole('button', { name: 'Team Wiki' })).toBeTruthy();
    expect(within(pins).getByText('1 of 6')).toBeTruthy();
    expect(within(pins).getAllByText('Pin from any item’s menu')).toHaveLength(5);
    // The pictures of What you can make open each app's start on its kind.
    const make = screen.getByRole('region', { name: 'What you can make' });
    const plan = within(make).getByRole('link', { name: /in liveplanner$/ });
    expect(plan.getAttribute('href')).toMatch(/\/new\?category=boards$/);
  });

  it('is arranged in Customise, which saves as it goes', async () => {
    await writeSettings({ newTab: true });
    answer({ session: { signedIn: false } });
    render(<NewTab />);
    fireEvent.click(await screen.findByRole('button', { name: 'Customise' }));
    const panel = await screen.findByRole('dialog', { name: 'Customise' }, { timeout: 5_000 });
    await act(async () => fireEvent.click(within(panel).getByRole('radio', { name: /Blueprint/ })));
    await act(async () =>
      fireEvent.click(within(panel).getByRole('button', { name: 'Move Recent to Side' })),
    );
    expect(within(panel).getByText('Empty: the other column takes the width.')).toBeTruthy();
    expect(within(panel).getByRole('status').textContent).toBe(
      'Recent moved to place 4 of the side column',
    );
    const saved = (await readSettings()).newTabLayout;
    expect(saved.backdrop).toBe('blueprint');
    expect(saved.widgets.find((w) => w.id === 'recent')?.side).toBe(true);
    await act(async () => fireEvent.click(within(panel).getByRole('switch', { name: 'Greeting' })));
    expect((await readSettings()).newTabLayout.greeting).toBe(false);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: 'Customise' })).toBeNull();
  });

  it('turns itself off from Customise', async () => {
    await writeSettings({ newTab: true });
    answer({ session: { signedIn: false } });
    render(<NewTab />);
    fireEvent.click(await screen.findByRole('button', { name: 'Customise' }));
    const off = await screen.findByRole('button', { name: 'Turn Off New Tab Page' });
    await act(async () => fireEvent.click(off));
    expect(await screen.findByRole('textbox', { name: 'Search the web' })).toBeTruthy();
    expect(localStorage.getItem(HINT_KEY)).toBe('0');
  });
});
