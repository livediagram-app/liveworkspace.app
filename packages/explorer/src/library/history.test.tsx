// History on an item's menu: the item's own events in a dialog, one `itemHistory` page at a time, on a
// day-by-day rail with filter chips and runs of one kind by one person folded into one entry.
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { IndexError, type ItemEvent } from '@liveworkspace/index-client';
import { createFakeIndex, makeEvent, makeItem } from '../test/fakeClient';
import { Explorer } from '../explorer/Explorer';

function page(index: ReturnType<typeof createFakeIndex>, history?: boolean) {
  render(
    <Explorer
      app="liveplanner"
      client={index.client}
      view={{ kind: 'all' }}
      onNavigate={vi.fn()}
      itemHref={(i) => `/p/${i.id}`}
      onCreate={vi.fn()}
      viewerId="user_me"
      heroHidden
      {...(history === undefined ? {} : { history })}
    />,
  );
}

const openMenu = async () =>
  fireEvent.click((await screen.findAllByRole('button', { name: 'Menu for Item 1' }))[0]!);

async function openHistory() {
  await openMenu();
  fireEvent.click(await screen.findByRole('menuitem', { name: 'History' }));
  return screen.findByRole(
    'dialog',
    { name: 'History of Item 1' },
    // History's code loads on first open (lazy), beside the space page's head on a cold, loaded CI runner.
    { timeout: 5000 },
  );
}

const entries = (dialog: HTMLElement) =>
  dialog.querySelectorAll(':scope [data-history-event]:not([data-history-event] *)');

// One of item-1's events, `i` minutes ago.
const mine = (i: number, over: Partial<ItemEvent> = {}) =>
  makeEvent(i, { id: `e-${i}`, itemId: 'item-1', ...over });

// A fixed midday (local): the events are minutes old, so just after midnight they fall on yesterday's day, or on two
// days, and the Today heading and the folded runs are not there to find.
const NOW = new Date(2026, 11, 9, 12, 0);

describe('History', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'], now: NOW });
    localStorage.clear();
    localStorage.setItem('liveworkspace:explorer-view-mode', 'details');
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("shows the item's own events on a rail, and pages", async () => {
    // Alternating people, so nothing folds into a run.
    const events = Array.from({ length: 31 }, (_, i) =>
      mine(i + 1, {
        type: i === 0 ? 'renamed' : 'edited',
        actorId: i % 2 ? 'user_ada' : 'user_me',
        actorName: i % 2 ? 'Ada Lovelace' : null,
      }),
    );
    const index = createFakeIndex({
      items: [makeItem(1)],
      events: [...events, makeEvent(2, { id: 'other', itemId: 'item-2' })],
    });
    page(index);
    const dialog = await openHistory();
    await waitFor(() => expect(entries(dialog)).toHaveLength(30));
    expect(within(dialog).getByText('Plan Renamed')).toBeTruthy();
    expect(within(dialog).getAllByText('Ada Lovelace').length).toBeGreaterThan(0);
    expect(within(dialog).getAllByText('You').length).toBeGreaterThan(0);
    const asked = index.calls.filter((c) => c.method === 'itemHistory').map((c) => c.args);
    expect(asked).toEqual([['item-1', { limit: 30 }]]);
    // More remain: the counts say so.
    const summary = () => dialog.querySelector<HTMLElement>('[data-history-summary]')!;
    expect(within(summary()).getByText('30+ events')).toBeTruthy();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Show older events' }));
    await waitFor(() => expect(entries(dialog)).toHaveLength(31));
    expect(within(dialog).queryByRole('button', { name: 'Show older events' })).toBeNull();
    expect(within(summary()).getByText('31 events')).toBeTruthy();
    expect(index.calls.filter((c) => c.method === 'itemHistory')).toHaveLength(2);
  });

  it('is an ordered list of days, each an ordered list, with machine-readable times', async () => {
    page(createFakeIndex({ items: [makeItem(1)], events: [mine(1, { type: 'edited' })] }));
    const dialog = await openHistory();
    const list = await within(dialog).findByRole('list', { name: 'Events, newest first' });
    expect(list.tagName).toBe('OL');
    const day = within(list).getAllByRole('listitem')[0]!;
    expect(within(day).getByRole('heading', { level: 3, name: /Today/ })).toBeTruthy();
    const times = dialog.querySelectorAll('time[datetime]');
    expect(times.length).toBeGreaterThan(1);
    // The item's own header: its name is the dialog's heading, and its app wears its mark.
    expect(within(dialog).getByRole('heading', { level: 2, name: 'Item 1' })).toBeTruthy();
    expect(dialog.querySelector('[data-app-mark="liveplanner"]')).toBeTruthy();
  });

  it('links an address in a comment it quotes (linked-text.md)', async () => {
    const events = [mine(1, { type: 'commented', detail: { text: 'See https://example.com/a.' } })];
    page(createFakeIndex({ items: [makeItem(1)], events }));
    const dialog = await openHistory();
    const link = await within(dialog).findByRole('link', { name: 'https://example.com/a' });
    expect(link.getAttribute('rel')).toBe('noopener noreferrer');
  });

  it('folds a run of one kind by one person, and deals it out on request', async () => {
    const events = [
      mine(1, { type: 'renamed', detail: { from: 'B' } }),
      mine(2, { type: 'renamed', detail: { from: 'A' } }),
      mine(3, { type: 'renamed', detail: { from: 'Untitled' } }),
      mine(4, { type: 'edited', actorId: 'user_ada', actorName: 'Ada' }),
    ];
    page(createFakeIndex({ items: [makeItem(1)], events }));
    const dialog = await openHistory();
    await waitFor(() => expect(entries(dialog)).toHaveLength(2));
    expect(within(dialog).getByText('3 times')).toBeTruthy();
    const toggle = within(dialog).getByRole('button', { name: /Show all 3/ });
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    const run = within(dialog).getByRole('list', { name: 'Plan Renamed, 3 times' });
    expect(within(run).getAllByRole('listitem')).toHaveLength(3);
    expect(within(run).getByText('Was “\u2068Untitled\u2069”')).toBeTruthy();
  });

  it("names an agent's create and update for its person with the AI sparkle; a person's change, the person", async () => {
    const claude = { agent: 'Claude Code', via: 'mcp' };
    const events = [
      mine(1, { type: 'edited', actorId: 'user_ada', actorName: 'Ada', detail: claude }),
      mine(2, { type: 'edited', actorId: 'user_ada', actorName: 'Ada' }),
      // An old event, from before agents were named: the person, as it always was.
      mine(3, { type: 'edited', actorId: 'user_bo', actorName: 'Bo', detail: null }),
      mine(4, { type: 'created', actorId: 'user_me', detail: { source: 'ai', ...claude } }),
    ];
    page(createFakeIndex({ items: [makeItem(1)], events }));
    const dialog = await openHistory();
    await waitFor(() => expect(entries(dialog)).toHaveLength(4));
    const [update, own, old, made] = [...entries(dialog)] as HTMLElement[];
    expect(within(update!).getByText('Claude Code for Ada')).toBeTruthy();
    expect(within(update!).getByRole('img', { name: 'Edited by AI' })).toBeTruthy();
    expect(within(own!).getByText('Ada')).toBeTruthy();
    expect(own!.querySelector('[data-history-ai]')).toBeNull();
    expect(within(old!).getByText('Bo')).toBeTruthy();
    expect(old!.querySelector('[data-history-ai]')).toBeNull();
    expect(within(made!).getByText('Plan Made by AI')).toBeTruthy();
    expect(within(made!).getByText('Claude Code for you')).toBeTruthy();
    expect(within(made!).getByRole('img', { name: 'Made by AI' })).toBeTruthy();
  });

  it('says when nothing has happened', async () => {
    page(createFakeIndex({ items: [makeItem(1)] }));
    const dialog = await openHistory();
    expect(await within(dialog).findByText('Nothing has happened yet')).toBeTruthy();
    expect(dialog.querySelector('[data-history-summary]')).toBeNull();
  });

  it('says a failed read failed, never "nothing has happened", and tries again', async () => {
    const index = createFakeIndex({ items: [makeItem(1)], events: [mine(1, { type: 'edited' })] });
    index.fail.set('itemHistory', new IndexError(500, 'internal'));
    page(index);
    const dialog = await openHistory();
    expect(await within(dialog).findByRole('alert')).toBeTruthy();
    expect(within(dialog).queryByText('Nothing has happened yet')).toBeNull();
    index.fail.delete('itemHistory');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Try Again' }));
    await waitFor(() => expect(entries(dialog)).toHaveLength(1));
  });

  it('shows a busy skeleton while the first page loads', async () => {
    const index = createFakeIndex({ items: [makeItem(1)], events: [mine(1, { type: 'edited' })] });
    index.hold.add('itemHistory');
    page(index);
    const dialog = await openHistory();
    expect(within(dialog).getByLabelText('Loading history').getAttribute('aria-busy')).toBe('true');
    index.hold.delete('itemHistory');
    index.release();
    await waitFor(() => expect(entries(dialog)).toHaveLength(1));
  });

  it('is left off an item reached through a share link: History is for whoever reaches it directly', async () => {
    render(
      <Explorer
        app="liveplanner"
        client={
          createFakeIndex({ items: [makeItem(1, { sharedVia: 'code-1', ownerId: 'user_o' })] })
            .client
        }
        view={{ kind: 'shared' }}
        onNavigate={vi.fn()}
        itemHref={(i) => `/p/${i.id}`}
        onCreate={vi.fn()}
        viewerId="user_me"
        heroHidden
      />,
    );
    await openMenu();
    expect(await screen.findByRole('menuitem', { name: 'Open' })).toBeTruthy();
    expect(screen.queryByRole('menuitem', { name: 'History' })).toBeNull();
  });

  it('is left off when the host turns it off', async () => {
    page(createFakeIndex({ items: [makeItem(1)] }), false);
    await openMenu();
    expect(await screen.findByRole('menuitem', { name: 'Rename' })).toBeTruthy();
    expect(screen.queryByRole('menuitem', { name: 'History' })).toBeNull();
  });
});
