// @vitest-environment jsdom

// Connect File's wizard (liveworkspace/docs/specs/004-index/connected-tabs.md "From the tab bar", "The Connect File
// wizard", Work Tracker 1814): two doors, Create Something New first; a gallery of every app's kinds with the host's
// suggestion first; a name and template step that makes the file beside the host and connects it; and Connect an
// Existing File, the start screen's list unchanged. Back, Escape, the arrow keys and focus on every step, and nothing
// left behind when making fails or is cancelled.
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  BESIDE_KIND_IDS,
  BESIDE_OFFERS,
  IndexError,
  type ConnectionMade,
  type Item,
} from '@liveworkspace/index-client';
import { configureWorkbench, WORKBENCH_DEFAULTS } from '../../bindings';
import { testBindings } from '../../lib/testing/bindings';
import { EXPLAINER_FOLD_QUERY, EXPLAINER_HIDE_QUERY } from './connect-create';
import { ConnectFileDialog, type ConnectFileDialogProps } from './ConnectFileDialog';

afterEach(() => {
  cleanup();
  configureWorkbench(WORKBENCH_DEFAULTS);
});

const PLAN = {
  id: 'p1',
  app: 'liveplanner',
  kind: 'plan',
  title: 'Launch plan',
  ownerId: 'me',
  teamId: null,
  folderId: null,
  createdAt: 1,
  updatedAt: 2,
  trashedAt: null,
  summary: {},
  access: 'edit',
} as unknown as Item;
const MADE: ConnectionMade = {
  connection: { id: 'cn_abcdefghijklmnopqrstuvwx', app: 'liveplanner', itemId: 'p1' },
  name: 'Launch plan',
  level: 'edit',
  reverse: null,
};
const DECK: ConnectionMade = {
  connection: { id: 'cn_bbcdefghijklmnopqrstuvwx', app: 'livedocuments', itemId: 'd1' },
  name: 'Website Relaunch Deck',
  level: 'edit',
  reverse: {
    state: 'made',
    connection: { id: 'cn_cccdefghijklmnopqrstuvwx', app: 'liveplanner', itemId: 'host' },
    tabId: 'back-1',
  },
};

const setup = (over: Partial<ConnectFileDialogProps> = {}) => {
  const track = vi.fn();
  configureWorkbench(testBindings({ track }));
  const order: string[] = [];
  const client = {
    listItems: vi.fn().mockResolvedValue({ items: [PLAN], nextCursor: null }),
    makeConnection: vi.fn().mockResolvedValue(MADE),
    makeBeside: vi.fn().mockResolvedValue(DECK),
    takeBackConnection: vi.fn().mockResolvedValue(undefined),
    deleteItem: vi.fn().mockResolvedValue(undefined),
  };
  const props: ConnectFileDialogProps = {
    hostId: 'host',
    hostKind: 'plan',
    hostApp: 'liveplanner',
    hostTitle: 'Website Relaunch',
    hostManaged: true,
    connected: new Map(),
    grant: () => Promise.resolve('grant'),
    newTabId: () => 'new-tab',
    addTab: vi.fn().mockResolvedValue(undefined),
    onConnected: vi.fn(() => order.push('connected')),
    onGoTo: vi.fn(() => order.push('goTo')),
    onClose: vi.fn(() => order.push('close')),
    client,
    ...over,
  };
  render(<ConnectFileDialog {...props} />);
  return { props, order, client, track };
};

const kindTile = (name: string) => screen.findByRole('button', { name: new RegExp(`^${name},`) });

// Through the doors and the gallery to a kind's name step.
async function toNameStep(kind = 'Slide Deck') {
  fireEvent.click(await screen.findByRole('button', { name: 'Create Something New' }));
  fireEvent.click(await kindTile(kind));
  return screen.findByRole<HTMLInputElement>('textbox', { name: 'Name' });
}

describe('the first step', () => {
  it('is a dialog named Connect File, its two doors with Create Something New focused first', async () => {
    setup();
    expect(screen.getByRole('dialog', { name: 'Connect File' })).toBeTruthy();
    const create = screen.getByRole('button', { name: 'Create Something New' });
    expect(document.activeElement).toBe(create);
    expect(create.textContent).toContain('Suggested: Slide Deck');
    expect(screen.getByRole('button', { name: 'Connect an Existing File' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Back' })).toBeNull();
    expect(
      screen.getByText('Make something new beside Website Relaunch, or connect a file you have.'),
    ).toBeTruthy();
  });

  it('moves between the doors with the arrow keys, and Continue goes through the one chosen', async () => {
    setup();
    const create = screen.getByRole('button', { name: 'Create Something New' });
    fireEvent.keyDown(create, { key: 'ArrowRight' });
    const connect = screen.getByRole('button', { name: 'Connect an Existing File' });
    expect(document.activeElement).toBe(connect);
    fireEvent.keyDown(connect, { key: 'ArrowLeft' });
    expect(document.activeElement).toBe(create);
    fireEvent.keyDown(create, { key: 'ArrowDown' });
    fireEvent.keyDown(connect, { key: 'Tab' });
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(await screen.findByRole('dialog', { name: 'Connect an Existing File' })).toBeTruthy();
  });

  it('closes from its close button and on Escape, connecting nothing', async () => {
    const { props } = setup();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(props.onClose).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(props.onClose).toHaveBeenCalledTimes(2);
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    await waitFor(() => expect(props.onClose).toHaveBeenCalledTimes(3));
    expect(props.onConnected).not.toHaveBeenCalled();
  });
});

// Work Tracker 1840: What connecting does, under the doors; whole on a tall window, chips on a short one or a phone,
// gone where only the doors fit. jsdom has no matchMedia, so each fold is a stand-in answering the queries asked.
describe('what connecting does', () => {
  const realMatchMedia = window.matchMedia;
  afterEach(() => {
    window.matchMedia = realMatchMedia;
  });
  const answering = (matched: readonly string[]) => {
    window.matchMedia = ((query: string) => ({
      matches: matched.includes(query),
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    })) as unknown as typeof window.matchMedia;
  };

  it('shows three points under the doors, outside their group, with nothing to focus', () => {
    setup();
    const explainer = screen.getByRole('region', { name: 'What connecting does' });
    expect(explainer.getAttribute('data-connect-explainer')).toBe('full');
    expect(screen.getByRole('heading', { name: 'What connecting does' })).toBeTruthy();
    const points = within(explainer).getAllByRole('listitem');
    expect(points.map((p) => p.getAttribute('data-connect-point'))).toEqual(['tab', 'role', 'own']);
    expect(explainer.textContent).toContain('Opens as a tab here');
    expect(explainer.textContent).toContain(
      'Anyone who can open this plan can open it, at the role you pick.',
    );
    expect(explainer.textContent).toContain('Removing the tab never touches it');
    const doors = screen.getByRole('group', { name: 'Choose what to do' });
    expect(doors.contains(explainer)).toBe(false);
    expect(explainer.querySelector('button, a, input, [tabindex]')).toBeNull();
    // Its tiles paint from the hero header's tokens.
    expect(explainer.style.getPropertyValue('--hero-wash')).toContain('light-dark(');
  });

  it('holds one height that never pushes the footer off: short of a short window, a tall sheet on a phone', () => {
    setup();
    const panel = screen.getByRole('dialog', { name: 'Connect File' });
    expect(panel.className).toContain('max-sm:h-[calc(100dvh-3.5rem');
    const body = panel.querySelector('[data-connect-wizard]')!;
    expect(body.className).toContain('h-[min(38rem,80vh,calc(100dvh-8.5rem))]');
    expect(body.className).toContain('max-sm:flex-1');
  });

  it('leaves the arrow keys to the doors: past the last door is the first again', () => {
    setup();
    const create = screen.getByRole('button', { name: 'Create Something New' });
    const connect = screen.getByRole('button', { name: 'Connect an Existing File' });
    fireEvent.keyDown(create, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(connect);
    fireEvent.keyDown(connect, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(create);
  });

  it('folds to chips on a short window or a phone, its lines still read', () => {
    answering([EXPLAINER_FOLD_QUERY]);
    setup();
    const explainer = screen.getByRole('region', { name: 'What connecting does' });
    expect(explainer.getAttribute('data-connect-explainer')).toBe('chips');
    expect(screen.getByRole('heading', { name: 'What connecting does' }).className).toContain(
      'sr-only',
    );
    const chip = explainer.querySelector('[data-connect-point="own"]')!;
    expect(chip.textContent).toBe(
      'Still its own file: Removing the tab never touches it, and its Share lists the link.',
    );
    expect(chip.querySelector('.sr-only')?.textContent).toContain('Removing the tab');
  });

  it('is gone where only the doors fit, and on every later step', async () => {
    answering([EXPLAINER_FOLD_QUERY, EXPLAINER_HIDE_QUERY]);
    setup();
    expect(screen.getByRole('button', { name: 'Create Something New' })).toBeTruthy();
    expect(screen.queryByRole('region', { name: 'What connecting does' })).toBeNull();
    window.matchMedia = realMatchMedia;
    cleanup();
    setup();
    fireEvent.click(screen.getByRole('button', { name: 'Create Something New' }));
    await kindTile('Slide Deck');
    expect(screen.queryByRole('region', { name: 'What connecting does' })).toBeNull();
  });
});

describe('Connect an Existing File', () => {
  it("is today's list: connecting closes the dialog before the new tab opens", async () => {
    const { props, order } = setup();
    fireEvent.click(screen.getByRole('button', { name: 'Connect an Existing File' }));
    expect(await screen.findByRole('textbox', { name: 'Find a file' })).toBeTruthy();
    fireEvent.click(await screen.findByText('Launch plan'));
    await waitFor(() => expect(props.onConnected).toHaveBeenCalledWith('new-tab', MADE));
    expect(props.addTab).toHaveBeenCalledWith(MADE, 'new-tab');
    expect(order).toEqual(['close', 'connected']);
  });

  it('goes to a file already connected, closing first, and Back returns to the doors', async () => {
    const { props, order } = setup({ connected: new Map([['p1', 'c1']]) });
    fireEvent.click(screen.getByRole('button', { name: 'Connect an Existing File' }));
    await screen.findByText('Launch plan');
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(await screen.findByRole('button', { name: 'Create Something New' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Connect an Existing File' }));
    fireEvent.click(await screen.findByText('Launch plan'));
    await waitFor(() => expect(props.onGoTo).toHaveBeenCalledWith('c1'));
    expect(order).toEqual(['close', 'goTo']);
  });

  it('offers Create Something New when nothing is recent, which leads to the gallery', async () => {
    const { client } = setup({ onOpenExplorer: vi.fn() });
    client.listItems.mockResolvedValue({ items: [], nextCursor: null });
    fireEvent.click(screen.getByRole('button', { name: 'Connect an Existing File' }));
    expect(await screen.findByText('No recent files yet')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Open Explorer' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Create Something New' }));
    expect(await screen.findByRole('dialog', { name: 'Create Something New' })).toBeTruthy();
  });
});

describe('the gallery', () => {
  it("lists every app's kinds, the host's suggestion first and focused, and says where it lands", async () => {
    setup();
    fireEvent.click(screen.getByRole('button', { name: 'Create Something New' }));
    const deck = await kindTile('Slide Deck');
    expect(document.activeElement).toBe(deck);
    expect(screen.getByRole('heading', { name: 'Suggested for this plan' })).toBeTruthy();
    const tiles = document.querySelectorAll('[data-wizard-kind]');
    expect([...tiles].map((t) => t.getAttribute('data-wizard-kind')).sort()).toEqual(
      [...BESIDE_KIND_IDS].sort(),
    );
    expect(tiles[0]!.getAttribute('data-wizard-kind')).toBe('slide-deck');
    for (const name of [
      'Article',
      'Infographic',
      'Diagram',
      'Plan',
      'Design',
      'Knowledgebase',
      'Site',
    ])
      expect(await kindTile(name)).toBeTruthy();
    expect(screen.getByText('Made where this file is, and connected as a tab here.')).toBeTruthy();
  });

  it('moves through the kinds with the arrow keys; Continue picks the focused one; Back returns', async () => {
    setup();
    fireEvent.click(screen.getByRole('button', { name: 'Create Something New' }));
    const deck = await kindTile('Slide Deck');
    fireEvent.keyDown(deck, { key: 'ArrowDown' });
    const article = await kindTile('Article');
    expect(document.activeElement).toBe(article);
    fireEvent.keyDown(article, { key: 'ArrowUp' });
    expect(document.activeElement).toBe(deck);
    fireEvent.keyDown(deck, { key: 'ArrowLeft' });
    const last = await kindTile('Site');
    expect(document.activeElement).toBe(last);
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(await screen.findByRole('dialog', { name: 'New Site' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(await screen.findByRole('dialog', { name: 'Create Something New' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(await screen.findByRole('button', { name: 'Connect an Existing File' })).toBeTruthy();
  });

  it("suggests a template's offer first, starting on its template", async () => {
    setup({ hostApp: 'livedocuments', hostKind: 'document', offer: BESIDE_OFFERS.plan });
    fireEvent.click(screen.getByRole('button', { name: 'Create Something New' }));
    fireEvent.click(await kindTile('Plan'));
    expect(
      (await screen.findByRole('radio', { name: 'Project Planner' })).getAttribute('aria-checked'),
    ).toBe('true');
  });
});

describe('the name and template step', () => {
  it('prefills the name from the host, focused, with the blank start chosen and both ways on', async () => {
    setup();
    const input = await toNameStep();
    expect(input.value).toBe('Website Relaunch Deck');
    expect(document.activeElement).toBe(input);
    expect(screen.getByRole('radio', { name: 'Blank' }).getAttribute('aria-checked')).toBe('true');
    expect(screen.getByText('Made in the same place as Website Relaunch')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Tab Options/ }).textContent).toContain(
      'Editor · Both ways',
    );
  });

  it('makes the kind from the chosen template under the name, connects it, closes, then opens the tab', async () => {
    const { props, client, order, track } = setup();
    const input = await toNameStep();
    fireEvent.change(input, { target: { value: '  Launch Deck ' } });
    const blank = screen.getByRole('radio', { name: 'Blank' });
    fireEvent.keyDown(blank, { key: 'ArrowRight' });
    const keynote = screen.getByRole('radio', { name: 'Launch Keynote' });
    expect(keynote.getAttribute('aria-checked')).toBe('true');
    expect(document.activeElement).toBe(keynote);
    fireEvent.click(screen.getByRole('radio', { name: 'Quarterly Review' }));
    fireEvent.click(screen.getByRole('button', { name: 'Create Slide Deck' }));
    await waitFor(() => expect(props.onConnected).toHaveBeenCalledWith('new-tab', DECK));
    expect(client.makeBeside).toHaveBeenCalledWith(
      'host',
      {
        kind: 'slide-deck',
        template: 'quarterly-review',
        name: 'Launch Deck',
        tabId: 'new-tab',
        level: 'edit',
        both: true,
      },
      'grant',
    );
    expect(props.addTab).toHaveBeenCalledWith(DECK, 'new-tab');
    expect(order).toEqual(['close', 'connected']);
    expect(track).toHaveBeenCalledWith('Tab', 'Added', 'ConnectedBoth');
    expect(client.deleteItem).not.toHaveBeenCalled();
  });

  it('shows the making checklist while it runs, with no Back', async () => {
    const { client } = setup();
    let finish: (made: ConnectionMade) => void = () => {};
    client.makeBeside.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    await toNameStep('Diagram');
    fireEvent.submit(screen.getByRole('textbox', { name: 'Name' }).closest('form')!);
    const status = await screen.findByRole('status');
    expect(status.textContent).toContain('Making Website Relaunch Diagram in livediagram');
    expect(status.textContent).toContain('in progress');
    expect(screen.queryByRole('button', { name: 'Back' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Creating' }).getAttribute('aria-busy')).toBe('true');
    await act(async () => finish(DECK));
  });

  it('sets the role and one way in Tab Options, which it sends', async () => {
    const { client, track } = setup();
    await toNameStep('Article');
    const options = screen.getByRole('button', { name: /Tab Options/ });
    expect(options.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(options);
    expect(options.getAttribute('aria-expanded')).toBe('true');
    fireEvent.click(await screen.findByRole('radio', { name: 'Viewer' }));
    fireEvent.click(screen.getByRole('switch', { name: 'Connect both files' }));
    expect(options.textContent).toContain('Viewer · One way');
    fireEvent.click(options);
    fireEvent.click(screen.getByRole('button', { name: 'Create Article' }));
    await waitFor(() => expect(client.makeBeside).toHaveBeenCalled());
    expect(client.makeBeside.mock.calls[0]![1]).toMatchObject({
      kind: 'article',
      template: 'blank-article',
      level: 'view',
      both: false,
    });
    await waitFor(() => expect(track).toHaveBeenCalledWith('Tab', 'Added', 'Connected'));
  });

  it('cannot create with an empty name', async () => {
    const { client } = setup();
    const input = await toNameStep();
    fireEvent.change(input, { target: { value: '   ' } });
    const create = screen.getByRole<HTMLButtonElement>('button', { name: 'Create Slide Deck' });
    expect(create.disabled).toBe(true);
    fireEvent.submit(input.closest('form')!);
    expect(client.makeBeside).not.toHaveBeenCalled();
  });

  it('says a host reached through a link makes it in My Work, with both ways off and locked', async () => {
    const { client } = setup({ hostManaged: false });
    fireEvent.click(screen.getByRole('button', { name: 'Create Something New' }));
    expect(
      await screen.findByText('Made in your My Work and connected as a tab here.'),
    ).toBeTruthy();
    fireEvent.click(await kindTile('Slide Deck'));
    expect((await screen.findByRole('note')).textContent).toContain(
      'You reach Website Relaunch through a link',
    );
    expect(screen.getByText('Made in your My Work')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Tab Options/ }));
    expect(
      screen.getByRole<HTMLButtonElement>('switch', { name: 'Connect both files' }).disabled,
    ).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Create Slide Deck' }));
    await waitFor(() => expect(client.makeBeside).toHaveBeenCalled());
    expect(client.makeBeside.mock.calls[0]![1]).toMatchObject({ both: false });
  });

  it('names a file "New <kind>" when the host has no name', async () => {
    setup({ hostTitle: '  ' });
    expect((await toNameStep('Plan')).value).toBe('New Plan');
  });
});

describe('when making fails', () => {
  const tabs = () => {
    let n = 0;
    return () => `tab-${(n += 1)}`;
  };

  it('tries again with the same tab, so a file made unheard is found', async () => {
    const { client, props } = setup({ newTabId: tabs() });
    client.makeBeside.mockRejectedValueOnce(new IndexError(503, 'unavailable'));
    await toNameStep();
    fireEvent.click(screen.getByRole('button', { name: 'Create Slide Deck' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Try Again' }));
    await waitFor(() => expect(props.onConnected).toHaveBeenCalledWith('tab-1', DECK));
    expect(client.makeBeside.mock.calls[1]).toEqual(client.makeBeside.mock.calls[0]);
  });

  it('closed before an answer that never comes, asks once more and bins the file', async () => {
    const { client, props } = setup({ newTabId: tabs() });
    let fail: (e: unknown) => void = () => {};
    client.makeBeside.mockReturnValueOnce(new Promise((_, reject) => (fail = reject)));
    await toNameStep();
    fireEvent.click(screen.getByRole('button', { name: 'Create Slide Deck' }));
    await screen.findByRole('status');
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await act(async () => fail(new IndexError(503, 'unavailable')));
    await waitFor(() => expect(client.deleteItem).toHaveBeenCalledWith('d1', { permanent: false }));
    expect(client.makeBeside.mock.calls[1]).toEqual(client.makeBeside.mock.calls[0]);
    expect(props.addTab).not.toHaveBeenCalled();
  });

  it('returns to the name step and says so, offering Try Again', async () => {
    const { client, props } = setup();
    client.makeBeside.mockRejectedValueOnce(new IndexError(503, 'unavailable'));
    await toNameStep();
    fireEvent.click(screen.getByRole('button', { name: 'Create Slide Deck' }));
    expect((await screen.findByRole('alert')).textContent).toBe(
      'The deck could not be made just now. Nothing was saved and no tab was added. Try again.',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Try Again' }));
    await waitFor(() => expect(props.onConnected).toHaveBeenCalledWith('new-tab', DECK));
  });

  it('takes the made file away when its tab cannot go in', async () => {
    const { client, props } = setup({
      addTab: vi.fn().mockRejectedValue(new Error('save failed')),
    });
    await toNameStep();
    fireEvent.click(screen.getByRole('button', { name: 'Create Slide Deck' }));
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(client.takeBackConnection).toHaveBeenCalledWith(DECK.connection.id, 'grant');
    expect(client.deleteItem).toHaveBeenCalledWith('d1', { permanent: true });
    expect(props.onConnected).not.toHaveBeenCalled();
  });

  it('says the index is out of reach when there is no grant', async () => {
    const { client } = setup({ grant: () => Promise.resolve(null) });
    await toNameStep();
    fireEvent.click(screen.getByRole('button', { name: 'Create Slide Deck' }));
    expect((await screen.findByRole('alert')).textContent).toContain('could not be made just now');
    expect(client.makeBeside).not.toHaveBeenCalled();
  });

  it('closed while making, opens nothing and takes the made file away', async () => {
    const { client, props } = setup();
    let finish: (made: ConnectionMade) => void = () => {};
    client.makeBeside.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    await toNameStep();
    fireEvent.click(screen.getByRole('button', { name: 'Create Slide Deck' }));
    await screen.findByRole('status');
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(props.onClose).toHaveBeenCalledTimes(1);
    await act(async () => finish(DECK));
    await waitFor(() => expect(client.deleteItem).toHaveBeenCalledWith('d1', { permanent: true }));
    expect(props.addTab).not.toHaveBeenCalled();
    expect(props.onConnected).not.toHaveBeenCalled();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
