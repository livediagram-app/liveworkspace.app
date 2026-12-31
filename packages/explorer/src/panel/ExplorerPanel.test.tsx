import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { IndexError } from '@liveworkspace/index-client';
import { createFakeIndex, makeItem } from '../test/fakeClient';
import { requestMoveCurrent, useMoveCurrentRequest } from './move-current-request';
import {
  EXPLORER_POPOVER_HEIGHT,
  EXPLORER_POPOVER_WIDTH,
  ExplorerPanel,
  type ExplorerPanelProps,
} from './ExplorerPanel';
import type { ThisBrowserHost } from '../explorer/ThisBrowser';
import { writeThisBrowser, type ThisBrowserItem } from '../this-browser';
import { comeBackToPage, leaveReturnClock } from '../data/return-to-tab-testing';

const itemHref: ExplorerPanelProps['itemHref'] = (item) => `/project/${item.id}`;

function renderPanel(
  index: ReturnType<typeof createFakeIndex>,
  over: Partial<ExplorerPanelProps> = {},
) {
  const onOpenExplorer = vi.fn();
  render(
    <ExplorerPanel
      app="liveplanner"
      client={index.client}
      itemHref={itemHref}
      onCreate={vi.fn()}
      onOpenExplorer={onOpenExplorer}
      {...over}
    />,
  );
  return { onOpenExplorer };
}

describe('<ExplorerPanel>', () => {
  beforeEach(() => localStorage.clear());
  afterEach(cleanup);

  it("names one popover size for every editor's panel", () => {
    expect(EXPLORER_POPOVER_WIDTH).toBe('w-[clamp(44rem,calc(100vw-10rem),64rem)]');
    expect(EXPLORER_POPOVER_HEIGHT).toBe('45rem');
  });

  // Work Tracker 1858: no rail, no pane and no Inbox list; Home's dashboard under This <Kind> (Work Tracker 2057).
  it('draws no rail and no Inbox list: This Plan on top with the notice, then the widgets', async () => {
    const item = makeItem(1);
    renderPanel(createFakeIndex({ items: [item] }), {
      current: item,
      currentId: item.id,
      viewerId: 'user_me',
      notice: <p>Sign in note</p>,
    });
    expect(screen.queryByRole('navigation', { name: 'Explorer sections' })).toBeNull();
    const top = screen.getByRole('region', { name: 'This Plan' });
    const card = within(top).getByRole('region', { name: 'Current plan' });
    expect(card.compareDocumentPosition(within(top).getByText('Sign in note'))).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
    for (const name of [
      'Comments Here',
      'Here Now',
      'Your Dashboard',
      'Recent',
      'Inbox',
      'Live Now',
    ])
      expect(await screen.findByRole('heading', { name })).toBeTruthy();
  });

  it("opens the Share dialog from This Plan's heading, for someone who may share it", async () => {
    const item = makeItem(1);
    renderPanel(createFakeIndex({ items: [item] }), { current: item, currentId: item.id });
    const top = screen.getByRole('region', { name: 'This Plan' });
    fireEvent.click(within(top).getByRole('button', { name: 'Share' }));
    expect(await screen.findByRole('dialog', { name: /Share/ })).toBeTruthy();
    cleanup();
    const viewOnly = makeItem(2, { access: 'view' });
    renderPanel(createFakeIndex({ items: [viewOnly] }), {
      current: viewOnly,
      currentId: viewOnly.id,
    });
    const other = screen.getByRole('region', { name: 'This Plan' });
    expect(within(other).queryByRole('button', { name: 'Share' })).toBeNull();
  });

  it('opens the Inbox in the full Explorer from the Inbox widget and the foot', async () => {
    const opened = makeItem(1, { lastOpenedAt: 5_000_000 });
    const { onOpenExplorer } = renderPanel(createFakeIndex({ items: [opened] }), {
      viewerId: 'user_me',
    });
    const inbox = await waitFor(() => {
      const el = document.querySelector<HTMLElement>('[data-home-section="inbox"]');
      expect(el).toBeTruthy();
      return el!;
    });
    fireEvent.click(await within(inbox).findByRole('link', { name: /Open Inbox/ }));
    expect(onOpenExplorer).toHaveBeenLastCalledWith({ kind: 'inbox' });
    const foot = document.querySelector<HTMLAnchorElement>('[data-panel-inbox-link]')!;
    expect(foot.getAttribute('href')).toBe('/explorer/inbox');
    fireEvent.click(foot);
    expect(onOpenExplorer).toHaveBeenCalledTimes(2);
    // A new tab is the browser's own.
    fireEvent.click(foot, { metaKey: true });
    expect(onOpenExplorer).toHaveBeenCalledTimes(2);
  });

  it("shows the editor's own title over the copy it read, following each rename without asking the index again", () => {
    const item = makeItem(1, { title: 'Old name' });
    const index = createFakeIndex({ items: [item] });
    const props = {
      app: 'liveplanner' as const,
      client: index.client,
      itemHref,
      onCreate: vi.fn(),
      current: item,
      currentId: item.id,
    };
    const { rerender } = render(<ExplorerPanel {...props} currentTitle="Old name" />);
    const card = () => screen.getByRole('region', { name: 'Current plan' });
    expect(within(card()).getByText('Old name')).toBeTruthy();
    rerender(<ExplorerPanel {...props} currentTitle="Renamed in the header" />);
    expect(within(card()).getByText('Renamed in the header')).toBeTruthy();
    expect(within(card()).queryByText('Old name')).toBeNull();
    expect(index.count('getItem')).toBe(0);
    // With no title from the editor, the copy it read.
    rerender(<ExplorerPanel {...props} currentTitle={null} />);
    expect(within(card()).getByText('Old name')).toBeTruthy();
  });

  // Work Tracker 1461: duplicated, then renamed on the Explorer page, the editor still holds the copy's name; the
  // index's newer title wins until the editor's own changes after the read.
  it("shows the index's title over an editor title older than the read, then each rename after it", () => {
    const read = makeItem(1, { title: 'Renamed on the Explorer page' });
    const index = createFakeIndex({ items: [read] });
    const props = {
      app: 'liveplanner' as const,
      client: index.client,
      itemHref,
      onCreate: vi.fn(),
      currentId: read.id,
    };
    const card = () => screen.getByRole('region', { name: 'Current plan' });
    const { rerender } = render(
      <ExplorerPanel {...props} current={read} currentTitle="Item 1 (copy)" />,
    );
    expect(within(card()).getByText('Renamed on the Explorer page')).toBeTruthy();
    expect(within(card()).queryByText('Item 1 (copy)')).toBeNull();
    // A collaborator's rename reaching the editor after the read.
    rerender(<ExplorerPanel {...props} current={read} currentTitle="Renamed by a collaborator" />);
    expect(within(card()).getByText('Renamed by a collaborator')).toBeTruthy();
    // The next opening's read is the index's again.
    const again = { ...read, title: 'Renamed in another app' };
    rerender(<ExplorerPanel {...props} current={again} currentTitle="Renamed by a collaborator" />);
    expect(within(card()).getByText('Renamed in another app')).toBeTruthy();
  });

  // Work Tracker 1471: a team item's card draws the host's picture of it, as the read gives it (its team, its version),
  // and the next opening's read draws it at its new version.
  it("draws a team item's preview on the current card, at the version each read gives", () => {
    const read = makeItem(1, { teamId: 'team-1', updatedAt: 100, summary: { empty: false } });
    const index = createFakeIndex({ items: [read] });
    const renderThumbnail: NonNullable<ExplorerPanelProps['renderThumbnail']> = (item, size) => (
      <img
        alt=""
        data-testid="preview"
        data-team={item.teamId ?? ''}
        data-version={item.updatedAt}
        data-size={size}
      />
    );
    const props = {
      app: 'liveplanner' as const,
      client: index.client,
      itemHref,
      onCreate: vi.fn(),
      currentId: read.id,
      renderThumbnail,
      teams: [{ id: 'team-1', name: 'Design' }],
    };
    const { rerender } = render(<ExplorerPanel {...props} current={read} />);
    const card = () => screen.getByRole('region', { name: 'Current plan' });
    const picture = () => within(card()).getByTestId('preview');
    expect(picture().dataset).toMatchObject({ team: 'team-1', version: '100', size: 'card' });
    expect(card().querySelector('[data-current-picture]')?.contains(picture())).toBe(true);
    rerender(<ExplorerPanel {...props} current={{ ...read, updatedAt: 200 }} />);
    expect(picture().dataset.version).toBe('200');
  });

  it("shows the editor's title on an offline item's card ahead of the list", () => {
    renderPanel(createFakeIndex({ items: [] }), {
      thisBrowser: {
        items: [
          {
            id: 'l1',
            title: 'Saved name',
            createdAt: 1,
            updatedAt: 2,
            lastOpenedAt: null,
            trashedAt: null,
          },
        ],
        itemHref: (i) => `/project/${i.id}`,
      },
      currentId: 'l1',
      currentTitle: 'Typed just now',
    });
    expect(
      within(screen.getByRole('region', { name: 'Current plan' })).getByText('Typed just now'),
    ).toBeTruthy();
  });

  it("hands the open item's Delete to the host, and trashes any other itself", async () => {
    const items = [1, 2].map((i) => makeItem(i, { lastOpenedAt: 5_000_000 - i }));
    const index = createFakeIndex({ items });
    const onTrashCurrent = vi.fn(async () => true);
    renderPanel(index, { current: items[0], currentId: items[0]!.id, onTrashCurrent });
    fireEvent.click(screen.getByRole('button', { name: 'Plan menu' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: /Delete/ }));
    await waitFor(() => expect(onTrashCurrent).toHaveBeenCalledWith(items[0]));
    expect(index.count('deleteItem')).toBe(0);
  });

  // Archived is closed (one-explorer.md "Archiving the open item"): the open item, once archived, is the host's to
  // leave, and the panel says nothing; any other item stays here with the usual toast.
  describe('archiving the open item', () => {
    const setup = () => {
      const items = [1, 2].map((i) => makeItem(i, { lastOpenedAt: 5_000_000 - i }));
      const index = createFakeIndex({ items });
      const onArchivedCurrent = vi.fn();
      renderPanel(index, {
        current: items[0],
        currentId: items[0]!.id,
        viewerId: 'user_me',
        onArchivedCurrent,
      });
      return { index, onArchivedCurrent };
    };

    it('hands the open item to the host once archived from its menu, saying nothing here', async () => {
      const { index, onArchivedCurrent } = setup();
      fireEvent.click(screen.getByRole('button', { name: 'Plan menu' }));
      fireEvent.click(await screen.findByRole('menuitem', { name: 'Move to Archived' }));
      await waitFor(() =>
        expect(onArchivedCurrent).toHaveBeenCalledWith(expect.objectContaining({ id: 'item-1' })),
      );
      expect(index.count('archiveItem')).toBe(1);
      expect(screen.queryByText('Moved “\u2068Item 1\u2069” to Archived.')).toBeNull();
    });

    it("hands it over from Change Folder's Archived too", async () => {
      const { index, onArchivedCurrent } = setup();
      fireEvent.click(screen.getByRole('button', { name: 'Plan menu' }));
      fireEvent.click(await screen.findByRole('menuitem', { name: 'Change Folder' }));
      const move = await screen.findByRole('dialog', { name: 'Move to folder' });
      fireEvent.click(within(move).getByRole('button', { name: /Choose a Space/ }));
      fireEvent.click(within(move).getByRole('button', { name: /Archived/ }));
      fireEvent.click(within(move).getByRole('button', { name: 'Move Here' }));
      await waitFor(() => expect(index.count('archiveItem')).toBe(1));
      await waitFor(() => expect(onArchivedCurrent).toHaveBeenCalledTimes(1));
    });

    it('says it here when the host takes none', async () => {
      const items = [makeItem(1, { lastOpenedAt: 5_000_000 })];
      const index = createFakeIndex({ items });
      renderPanel(index, { current: items[0], currentId: items[0]!.id, viewerId: 'user_me' });
      fireEvent.click(screen.getByRole('button', { name: 'Plan menu' }));
      fireEvent.click(await screen.findByRole('menuitem', { name: 'Move to Archived' }));
      expect(await screen.findByText('Moved “\u2068Item 1\u2069” to Archived.')).toBeTruthy();
    });
  });
});

describe("the panel's Offline", () => {
  beforeEach(() => localStorage.clear());

  const local = (
    id: string,
    title: string,
    extra: Partial<ThisBrowserItem> = {},
  ): ThisBrowserItem => ({
    id,
    title,
    createdAt: 1,
    updatedAt: 2,
    lastOpenedAt: null,
    trashedAt: null,
    ...extra,
  });

  const host = (over: Partial<ThisBrowserHost> = {}): ThisBrowserHost => ({
    items: [
      local('l1', 'Kept here'),
      local('l2', 'Also here'),
      local('l3', 'Gone', { trashedAt: 5 }),
    ],
    itemHref: (item) => `/project/${item.id}`,
    ...over,
  });

  it('hands the open one to the host once archived from its Current card, saying nothing here', async () => {
    const onArchivedCurrent = vi.fn();
    // The host's list is this browser's own (useThisBrowserList), so what it lists is stored.
    writeThisBrowser('liveplanner', host().items);
    renderPanel(createFakeIndex({ items: [] }), {
      thisBrowser: host(),
      current: null,
      currentId: 'l1',
      onArchivedCurrent,
    });
    const card = screen.getByRole('region', { name: 'Current plan' });
    fireEvent.click(within(card).getByRole('button', { name: /menu/i }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Move to Archived' }));
    expect(onArchivedCurrent).toHaveBeenCalledWith(expect.objectContaining({ id: 'l1' }));
    expect(screen.queryByText('Moved “\u2068Kept here\u2069” to Archived.')).toBeNull();
  });

  it('draws the Current card from Offline when the index has none for the open item', () => {
    const index = createFakeIndex({ items: [] });
    renderPanel(index, { thisBrowser: host(), current: null, currentId: 'l1' });
    const card = screen.getByRole('region', { name: 'Current plan' });
    expect(card.getAttribute('data-current-item')).toBe('this-browser');
    expect(within(card).getByText('Kept here')).toBeTruthy();
    expect(within(card).getByText('Offline')).toBeTruthy();
    expect(within(card).getByText(/^Updated /)).toBeTruthy();
  });

  it("prefers the index's copy, and draws no card for an item neither holds", () => {
    const item = makeItem(1);
    renderPanel(createFakeIndex({ items: [item] }), {
      thisBrowser: host(),
      current: item,
      currentId: item.id,
    });
    expect(
      screen.getByRole('region', { name: 'Current plan' }).getAttribute('data-current-item'),
    ).toBe('index');
    cleanup();
    renderPanel(createFakeIndex({ items: [] }), { thisBrowser: host(), currentId: 'nowhere' });
    expect(screen.queryByRole('region', { name: 'Current plan' })).toBeNull();
    cleanup();
    // A trashed one is not open-able: no card.
    renderPanel(createFakeIndex({ items: [] }), { thisBrowser: host(), currentId: 'l3' });
    expect(screen.queryByRole('region', { name: 'Current plan' })).toBeNull();
  });

  it("renames an offline item from its menu's Rename, which opens the same name field", async () => {
    const index = createFakeIndex({ items: [] });
    const onRenameCurrent = vi.fn();
    renderPanel(index, { thisBrowser: host(), currentId: 'l1', onRenameCurrent });
    const card = screen.getByRole('region', { name: 'Current plan' });
    fireEvent.click(within(card).getByRole('button', { name: 'Plan menu' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Rename' }));
    const input = within(card).getByRole('textbox', { name: 'Rename Kept here' });
    fireEvent.change(input, { target: { value: 'From the menu' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onRenameCurrent).toHaveBeenCalledWith('From the menu');
    expect(index.count('updateItem')).toBe(0);
  });

  it("renames an offline item through the editor's own rename, never the index", () => {
    const index = createFakeIndex({ items: [] });
    const onRenameCurrent = vi.fn();
    renderPanel(index, { thisBrowser: host(), currentId: 'l1', onRenameCurrent });
    const card = screen.getByRole('region', { name: 'Current plan' });
    fireEvent.click(within(card).getByRole('button', { name: 'Rename Kept here' }));
    const input = within(card).getByRole('textbox', { name: 'Rename Kept here' });
    fireEvent.change(input, { target: { value: 'Kept and renamed' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onRenameCurrent).toHaveBeenCalledWith('Kept and renamed');
    expect(index.count('updateItem')).toBe(0);
  });

  // one-explorer.md "Rename from the search": the editors' Rename <Kind> command.
  describe('the rename request', () => {
    it("opens the index card's name field, focused with the name selected, once per request", () => {
      const item = makeItem(1, { title: 'Roadmap' });
      const index = createFakeIndex({ items: [item] });
      const onRenameCurrentHandled = vi.fn();
      const props = {
        app: 'liveplanner' as const,
        client: index.client,
        itemHref,
        onCreate: vi.fn(),
        current: item,
        currentId: item.id,
        onRenameCurrentHandled,
      };
      const { rerender } = render(<ExplorerPanel {...props} renameCurrentRequest={0} />);
      const card = () => screen.getByRole('region', { name: 'Current plan' });
      expect(within(card()).queryByRole('textbox')).toBeNull();
      rerender(<ExplorerPanel {...props} renameCurrentRequest={1} />);
      const input = within(card()).getByRole<HTMLInputElement>('textbox', {
        name: 'Rename Roadmap',
      });
      expect(document.activeElement).toBe(input);
      expect([input.selectionStart, input.selectionEnd]).toEqual([0, 'Roadmap'.length]);
      expect(onRenameCurrentHandled).toHaveBeenCalledTimes(1);
      // Escape ends it; the host's cleared request (0) asks nothing more.
      fireEvent.keyDown(input, { key: 'Escape' });
      rerender(<ExplorerPanel {...props} renameCurrentRequest={0} />);
      expect(within(card()).queryByRole('textbox')).toBeNull();
      expect(onRenameCurrentHandled).toHaveBeenCalledTimes(1);
    });

    it('takes a request already waiting when the panel mounts (its code was still loading)', () => {
      const onRenameCurrent = vi.fn();
      const onRenameCurrentHandled = vi.fn();
      renderPanel(createFakeIndex({ items: [] }), {
        thisBrowser: host(),
        currentId: 'l1',
        onRenameCurrent,
        renameCurrentRequest: 4,
        onRenameCurrentHandled,
      });
      const card = screen.getByRole('region', { name: 'Current plan' });
      const input = within(card).getByRole('textbox', { name: 'Rename Kept here' });
      expect(document.activeElement).toBe(input);
      expect(onRenameCurrentHandled).toHaveBeenCalledTimes(1);
      fireEvent.change(input, { target: { value: 'Kept, renamed from search' } });
      fireEvent.keyDown(input, { key: 'Enter' });
      expect(onRenameCurrent).toHaveBeenCalledWith('Kept, renamed from search');
    });

    it('opens no field for someone who may not rename it, and still ends the request', () => {
      const item = makeItem(1, { title: 'Read only', access: 'view' });
      const onRenameCurrentHandled = vi.fn();
      renderPanel(createFakeIndex({ items: [item] }), {
        current: item,
        currentId: item.id,
        renameCurrentRequest: 1,
        onRenameCurrentHandled,
      });
      const card = screen.getByRole('region', { name: 'Current plan' });
      expect(within(card).queryByRole('textbox')).toBeNull();
      expect(onRenameCurrentHandled).toHaveBeenCalledTimes(1);
    });
  });

  // The Share legend's Team stop (move-current-request): Change Folder on the open item, as its menu's.
  describe('move request', () => {
    function Pending({ seen }: { seen: (n: number) => void }) {
      seen(useMoveCurrentRequest());
      return null;
    }

    it('opens Change Folder on the current item and ends the ask', async () => {
      const item = makeItem(1, { title: 'Roadmap' });
      requestMoveCurrent();
      renderPanel(createFakeIndex({ items: [item] }), { current: item, currentId: item.id });
      expect(await screen.findByRole('dialog', { name: 'Move to folder' })).toBeTruthy();
      const seen = vi.fn();
      render(<Pending seen={seen} />);
      expect(seen).toHaveBeenLastCalledWith(0);
    });

    it('opens nothing for someone who may not move it, and still ends the ask', () => {
      const item = makeItem(1, { title: 'Read only', access: 'view' });
      requestMoveCurrent();
      renderPanel(createFakeIndex({ items: [item] }), { current: item, currentId: item.id });
      expect(screen.queryByRole('dialog', { name: 'Move to folder' })).toBeNull();
      const seen = vi.fn();
      render(<Pending seen={seen} />);
      expect(seen).toHaveBeenLastCalledWith(0);
    });
  });

  it("gives an offline item Offline's menu: Sync in place, Delete after asking", async () => {
    const sync = vi.fn();
    const remove = vi.fn();
    const index = createFakeIndex({ items: [] });
    renderPanel(index, { thisBrowser: host({ sync, remove }), currentId: 'l1' });
    const card = screen.getByRole('region', { name: 'Current plan' });
    fireEvent.click(within(card).getByRole('button', { name: 'Plan menu' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: /Sync Plan/ }));
    expect(sync).toHaveBeenCalledWith(expect.objectContaining({ id: 'l1' }));
    fireEvent.click(within(card).getByRole('button', { name: 'Plan menu' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: /Delete Plan/ }));
    const dialog = await screen.findByRole('dialog', { name: /Delete this plan/ });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));
    expect(remove).toHaveBeenCalledWith(expect.objectContaining({ id: 'l1' }));
    expect(index.count('deleteItem')).toBe(0);
  });

  // Work Tracker 1165: the card for an offline current item, whatever the index said and before the list has it.
  it('draws an offline current item from Offline with its Offline pill, over a copy the index read before', () => {
    const item = makeItem(1, { id: 'l1', title: 'Index copy' });
    renderPanel(createFakeIndex({ items: [item] }), {
      thisBrowser: host(),
      current: item,
      currentId: 'l1',
      currentOffline: true,
    });
    const card = screen.getByRole('region', { name: 'Current plan' });
    expect(card.getAttribute('data-current-item')).toBe('this-browser');
    expect(within(card).getByText('Kept here')).toBeTruthy();
    expect(within(card).getByText('Offline')).toBeTruthy();
  });

  it("draws a fresh offline item the list has not heard of from the editor's title, with Offline's menu", async () => {
    const sync = vi.fn();
    const index = createFakeIndex({ items: [] });
    renderPanel(index, {
      thisBrowser: host({ sync }),
      currentId: 'fresh',
      currentOffline: true,
      currentTitle: 'Untitled Plan',
    });
    const card = screen.getByRole('region', { name: 'Current plan' });
    expect(card.getAttribute('data-current-item')).toBe('this-browser');
    expect(within(card).getByText('Untitled Plan')).toBeTruthy();
    expect(within(card).getByText('Offline')).toBeTruthy();
    expect(within(card).getByText('Updated just now')).toBeTruthy();
    // Its actions are Offline's, so nothing goes to the index.
    fireEvent.click(within(card).getByRole('button', { name: 'Plan menu' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: /Sync Plan/ }));
    expect(sync).toHaveBeenCalledWith(expect.objectContaining({ id: 'fresh' }));
    expect(index.count('updateItem')).toBe(0);
    cleanup();
    // Not local in the editor's word, and neither holds it: no card, as before.
    renderPanel(createFakeIndex({ items: [] }), { thisBrowser: host(), currentId: 'fresh' });
    expect(screen.queryByRole('region', { name: 'Current plan' })).toBeNull();
  });

  it("draws the current card's picture in a 16:9 frame, 64 px tall, beside its name", () => {
    renderPanel(createFakeIndex({ items: [] }), {
      thisBrowser: host(),
      currentId: 'fresh',
      currentOffline: true,
      currentTitle: 'Untitled Plan',
    });
    const card = screen.getByRole('region', { name: 'Current plan' });
    const frame = card.querySelector<HTMLElement>('[data-current-picture]')!.className.split(' ');
    for (const c of ['aspect-[16/9]', 'h-16']) expect(frame).toContain(c);
  });
});

// Work Tracker 1461: renamed in another tab, a widget's rows show the new name on coming back, as the Current card
// does, with no reopening; a read that fails then keeps the rows; a closed panel asks nothing.
describe('<ExplorerPanel> widgets on a return to the page', () => {
  beforeEach(() => localStorage.clear());
  afterEach(leaveReturnClock);

  it('reads Recent again while the panel shows, keeping its rows when that read fails', async () => {
    const items = [1, 2].map((i) => makeItem(i, { lastOpenedAt: 5_000_000 - i }));
    const index = createFakeIndex({ items });
    renderPanel(index, { open: true });
    expect(await screen.findByText(items[0]!.title)).toBeTruthy();
    const reads = index.count('listItems');
    index.items[0]!.title = 'Renamed in another tab';
    act(() => comeBackToPage());
    expect(await screen.findByText('Renamed in another tab')).toBeTruthy();
    expect(index.count('listItems')).toBeGreaterThan(reads);
    index.fail.set('listItems', new IndexError(503, 'unavailable'));
    act(() => comeBackToPage());
    await act(async () => {});
    expect(screen.getByText('Renamed in another tab')).toBeTruthy();
  });

  it('asks nothing on a return while the panel is closed', async () => {
    const index = createFakeIndex({ items: [makeItem(1, { lastOpenedAt: 5_000_000 })] });
    renderPanel(index, { open: false });
    await screen.findByText('Item 1');
    const reads = index.count('listItems');
    act(() => comeBackToPage());
    await act(async () => {});
    expect(index.count('listItems')).toBe(reads);
  });
});
