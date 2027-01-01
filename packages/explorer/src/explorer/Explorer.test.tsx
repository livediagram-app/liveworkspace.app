import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ComponentType } from 'react';
import { IndexError, type Item } from '@liveworkspace/index-client';
import { createFakeIndex, makeItem } from '../test/fakeClient';
import type { ExplorerView } from '../views';
import { Explorer, type ExplorerProps } from './Explorer';
import { noteTrashCount, trashCountOf } from '../data/trash-count';

const itemHref: ExplorerProps['itemHref'] = (item, at) =>
  `https://${item.app}.app/open/${item.id}${at?.tabId ? `?tab=${at.tabId}&el=${at.elementId}` : ''}`;

function renderExplorer(
  index: ReturnType<typeof createFakeIndex>,
  view: ExplorerView,
  over: Partial<ExplorerProps> = {},
) {
  const onNavigate = vi.fn();
  const onCreate = vi.fn();
  const utils = render(
    <Explorer
      app="liveplanner"
      client={index.client}
      view={view}
      onNavigate={onNavigate}
      itemHref={itemHref}
      onCreate={onCreate}
      {...over}
    />,
  );
  return { ...utils, onNavigate, onCreate };
}

const rows = () => document.querySelectorAll('[data-item-row]');

// A New menu row's name and line, by the ids it points at.
const byIds = (el: Element, attr: string) =>
  (el.getAttribute(attr) ?? '')
    .split(' ')
    .map((id) => document.getElementById(id)?.textContent ?? '')
    .join(' ');
const accessibleName = (el: Element) => byIds(el, 'aria-labelledby');
const describedBy = (el: Element) => byIds(el, 'aria-describedby');

// Create, once the pane has settled: an empty place drops its chips' row as it loads (one-explorer.md, owner
// 2026-12-12), so the toolbar is laid again and a button found during the load is no longer the one on the page.
// The header's Which apps picker and one of its rows.
// The panel loads the first time it opens (HeaderScope.tsx), so wait for it.
async function openWhichApps() {
  fireEvent.click(screen.getByRole('button', { name: /^Which apps:/ }));
  await screen.findByRole('checkbox', { name: /^All Apps/ });
}
const appBox = (name: string | RegExp) =>
  screen.getByRole<HTMLInputElement>('checkbox', { name: typeof name === 'string' ? name : name });

async function openCreate() {
  await waitFor(() => {
    if (!screen.queryByRole('menu', { name: 'Create' }))
      fireEvent.click(screen.getByRole('button', { name: 'Create' }));
    expect(screen.getByRole('menu', { name: 'Create' })).toBeTruthy();
  });
}

// The words of a countdown hang on the moment they are read.
const pinned = () => void vi.useFakeTimers({ toFake: ['Date'], now: Date.UTC(2026, 11, 31, 12) });

describe('<Explorer>', () => {
  afterEach(() => void vi.useRealTimers());
  // Most cases read rows; the card default has its own case.
  beforeEach(() => localStorage.setItem('liveworkspace:explorer-view-mode', 'list'));

  it('asks the index once per list, never once per row or folder', async () => {
    const items = Array.from({ length: 2000 }, (_, i) => makeItem(i));
    const index = createFakeIndex({
      items,
      folders: [
        {
          id: 'f1',
          name: 'Specs',
          parentId: null,
          teamId: null,
          ownerId: 'u',
          createdAt: 1,
          updatedAt: 1,
        },
      ],
    });
    renderExplorer(index, { kind: 'all' });
    await waitFor(() => expect(rows().length).toBeGreaterThan(0));
    expect(index.count('listItems')).toBe(1);
    expect(index.count('listFolders')).toBe(1);
    expect(index.count('inbox')).toBe(1);
    // Windowed: a screenful of rows, not the page of 200.
    expect(rows().length).toBeLessThan(60);
    expect(screen.getByRole('heading', { name: 'My Work' })).toBeTruthy();
    expect(document.querySelector('[data-folder-row="f1"]')).toBeTruthy();
  });

  it('badges an item Public when its app says anyone can find it', async () => {
    const index = createFakeIndex({
      items: [makeItem(1, { summary: { public: true } }), makeItem(2)],
    });
    renderExplorer(index, { kind: 'all' });
    await waitFor(() => expect(rows().length).toBe(2));
    // A globe, named Public; a private item wears no mark (one-explorer.md "The file card: a dog-ear sheet").
    const marks = (n: number) =>
      [...document.querySelectorAll(`[data-item-row="${makeItem(n).id}"] [data-file-mark]`)].map(
        (m) => m.getAttribute('aria-label'),
      );
    expect(marks(1)).toEqual(['Public: anyone can find it']);
    expect(marks(2)).toEqual([]);
  });

  it("draws the host's marks beside each item's name and Updated time, in rows and cards", async () => {
    const index = createFakeIndex({ items: [makeItem(1), makeItem(2)] });
    const renderItemMark = vi.fn((item: Item, at: 'title' | 'time') =>
      item.id === makeItem(1).id ? <i data-mark={`${at}:${item.id}`} /> : null,
    );
    const { unmount } = renderExplorer(index, { kind: 'all' }, { renderItemMark });
    await waitFor(() => expect(rows().length).toBe(2));
    const first = document.querySelector(`[data-item-row="${makeItem(1).id}"]`)!;
    expect(first.querySelector(`[data-mark="title:${makeItem(1).id}"]`)).toBeTruthy();
    expect(first.querySelector(`[data-mark="time:${makeItem(1).id}"]`)).toBeTruthy();
    const second = document.querySelector(`[data-item-row="${makeItem(2).id}"]`)!;
    expect(second.querySelector('[data-mark]')).toBeNull();
    unmount();
    localStorage.setItem('liveworkspace:explorer-view-mode', 'card');
    renderExplorer(index, { kind: 'all' }, { renderItemMark });
    await waitFor(() =>
      expect(
        document.querySelector(`[data-item-card="${makeItem(1).id}"] [data-mark^="time:"]`),
      ).toBeTruthy(),
    );
  });

  it('with a Google Drive sync, marks My Work’s items, hands the bottom bar its sync icon and shows the pill', async () => {
    const index = createFakeIndex({ items: [makeItem(1), makeItem(2)] });
    const client = {
      config: vi.fn(async () => ({
        ok: true as const,
        data: { enabled: true, connected: true, clientId: 'c' },
      })),
      marks: vi.fn(async () => ({
        ok: true as const,
        data: {
          spaces: [
            {
              space: 'my_user_me',
              connectedBy: { name: 'Sam', you: true },
              paused: false,
              admin: {
                status: 'ok' as const,
                reason: null,
                marks: [
                  {
                    id: makeItem(1).id,
                    kind: 'item' as const,
                    state: 'synced' as const,
                    uploadedAt: makeItem(1).updatedAt,
                  },
                ],
                syncing: false,
                nextPassAt: null,
                lastSyncedAt: 0,
                pending: [],
                pendingTotal: 0,
              },
            },
          ],
        },
      })),
    };
    const drive = { client, workspaceOrigin: 'https://lw.test' };
    // The host's bar, drawn by the Explorer under the page, with the icon in the bar's chrome.
    const footer = ({ sync: Sync }: { sync: ComponentType<{ className: string }> }) => (
      <div data-host-bar="">
        <Sync className="bar-chrome" />
        <button type="button">Settings</button>
      </div>
    );
    const { unmount } = renderExplorer(
      index,
      { kind: 'all' },
      { drive, viewerId: 'user_me', footer },
    );
    await waitFor(() =>
      expect(
        document.querySelector(`[data-item-row="${makeItem(1).id}"] [data-drive-mark="synced"]`),
      ).toBeTruthy(),
    );
    // Not yet mirrored: waiting from the start, never blank.
    expect(
      document.querySelector(`[data-item-row="${makeItem(2).id}"] [data-drive-mark="waiting"]`),
    ).toBeTruthy();
    // The bar's icon counts it, left of Settings; the sidebar carries nothing of Drive's.
    const icon = await screen.findByRole('button', {
      name: 'Google Drive: Waiting to sync. 1 change',
    });
    expect(icon.closest('[data-host-bar]')).toBeTruthy();
    const settings = screen.getByRole('button', { name: 'Settings' });
    expect(icon.compareDocumentPosition(settings) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(icon.className).toBe('bar-chrome');
    expect(document.querySelector('aside [data-drive-sync]')).toBeNull();
    unmount();
    const { onNavigate } = renderExplorer(
      index,
      { kind: 'dashboard' },
      { drive, viewerId: 'user_me' },
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Sync Enabled: Google Drive' }));
    expect(onNavigate).toHaveBeenLastCalledWith(
      { kind: 'people', at: 'drive' },
      '/explorer/people?at=drive',
    );
  });

  it('shows no Drive marks, sync icon or pill for someone in no space with a sync', async () => {
    const index = createFakeIndex({ items: [makeItem(1)] });
    const client = {
      config: vi.fn(async () => ({
        ok: true as const,
        data: { enabled: true, connected: false, clientId: 'c' },
      })),
      marks: vi.fn(),
    };
    const drive = { client: client as never, workspaceOrigin: 'https://lw.test' };
    renderExplorer(
      index,
      { kind: 'dashboard' },
      {
        drive,
        viewerId: 'user_me',
        footer: ({ sync: Sync }) => (
          <div data-host-bar="">
            <Sync className="c" />
          </div>
        ),
      },
    );
    await waitFor(() => expect(client.config).toHaveBeenCalled());
    expect(await screen.findByRole('heading', { name: 'My Work' })).toBeTruthy();
    expect(document.querySelector('[data-host-bar]')).toBeTruthy();
    expect(document.querySelector('[data-drive-sync]')).toBeNull();
    expect(document.querySelector('[data-drive-sync-pill]')).toBeNull();
    expect(client.marks).not.toHaveBeenCalled();
  });

  it("moves a team folder's address onto its team's page in place, keeping its lens", async () => {
    const index = createFakeIndex({
      folders: [
        {
          id: 'ft',
          name: 'Team Specs',
          parentId: null,
          teamId: 'team1',
          ownerId: 'u',
          createdAt: 1,
          updatedAt: 1,
        },
        {
          id: 'fp',
          name: 'Mine',
          parentId: null,
          teamId: null,
          ownerId: 'u',
          createdAt: 1,
          updatedAt: 1,
        },
      ],
    });
    const { onNavigate, unmount } = renderExplorer(
      index,
      { kind: 'folder', id: 'ft', q: 'road' },
      { teams: [{ id: 'team1', name: 'Team One' }] },
    );
    await waitFor(() => expect(onNavigate).toHaveBeenCalled());
    const [to, href, options] = onNavigate.mock.calls[0]!;
    expect(to).toMatchObject({ kind: 'team', id: 'team1', folderId: 'ft', q: 'road' });
    expect(href).toContain('team1');
    expect(options).toEqual({ replace: true });
    unmount();
    // A personal folder stays where it is.
    const own = renderExplorer(index, { kind: 'folder', id: 'fp' });
    await screen.findByRole('heading', { name: 'Mine' });
    expect(own.onNavigate).not.toHaveBeenCalled();
  });

  it('says the app’s kind: New Plan on liveplanner, New Canvas on livediagram', async () => {
    const index = createFakeIndex();
    const { onCreate, unmount } = renderExplorer(index, { kind: 'folder', id: 'f9' });
    await openCreate();
    fireEvent.click(await screen.findByRole('menuitem', { name: 'New Plan' }));
    expect(onCreate).toHaveBeenCalledWith({ folderId: 'f9', teamId: null });
    unmount();
    renderExplorer(createFakeIndex(), { kind: 'all' }, { app: 'livediagram' });
    // The empty state's New opens the Create menu's rows (Work Tracker 1784), livediagram's New Canvas among them.
    const empty = await waitFor(() => {
      const el = document.querySelector<HTMLElement>('[data-empty-state]');
      if (!el) throw new Error('no empty state yet');
      return el;
    });
    fireEvent.click(within(empty).getByRole('button', { name: 'New' }));
    expect(await screen.findByRole('menuitem', { name: 'New Canvas' })).toBeTruthy();
  });

  it('offers each app’s New in no app, where the host passes newApps, and only the host’s in an app', async () => {
    const newApps = ['livediagram', 'liveplanner', 'livedocuments', 'livedesign'] as const;
    const first = renderExplorer(createFakeIndex(), { kind: 'folder', id: 'f9' }, { newApps });
    await openCreate();
    expect(screen.queryByRole('menuitem', { name: /New Canvas/ })).toBeNull();
    // The host's Create ends with New Project too, to liveworkspace's Start a Project.
    expect(screen.getByRole('menuitem', { name: /^New Project/ }).getAttribute('href')).toMatch(
      /\/kits$/,
    );
    fireEvent.click(screen.getByRole('menuitem', { name: 'New Plan' }));
    expect(first.onCreate).toHaveBeenLastCalledWith({ folderId: 'f9', teamId: null });
    first.unmount();
    const { onCreate } = renderExplorer(
      createFakeIndex(),
      { kind: 'folder', id: 'f9' },
      { newApps, inApp: false },
    );
    await openCreate();
    await screen.findByRole('menu', { name: 'Create' });
    // One row each, named by its name, its line its description: every app keeps its own line in every place.
    const menuRows = screen
      .getAllByRole('menuitem')
      .map((m) => [accessibleName(m), describedBy(m)]);
    expect(menuRows).toEqual([
      ['New Canvas', 'Diagrams, flows and whiteboards'],
      ['New Plan', 'Boards, sheets and forms'],
      ['New Document', 'Decks, articles and infographics'],
      ['New Design', 'Graphics, photos and 3D'],
      ['New Subfolder', 'Inside this folder'],
      ['New Project', 'Connected files across many apps'],
    ]);
    fireEvent.click(screen.getByRole('menuitem', { name: /New Design/ }));
    expect(onCreate).toHaveBeenLastCalledWith({ folderId: 'f9', teamId: null }, 'livedesign');
  });

  // Owner, 2026-12-09: no app filter. In an app the Explorer lists every app's items, each with its mark.
  it('opens on every app’s items in an app, each with its mark and linking to its own app, All Apps pressed', async () => {
    const index = createFakeIndex({
      items: [makeItem(1), makeItem(2, { app: 'livediagram', kind: 'canvas', title: 'Flow' })],
    });
    renderExplorer(index, { kind: 'all' });
    await waitFor(() => expect(rows()).toHaveLength(2));
    expect(index.calls.filter((c) => c.method === 'listItems').at(-1)!.args[0]).not.toHaveProperty(
      'app',
    );
    // The header's Which apps picker (owner, 2026-12-12): on All Apps every time it opens.
    expect(screen.getByRole('button', { name: 'Which apps: All Apps' })).toBeTruthy();
    await openWhichApps();
    expect(appBox(/^All Apps/).checked).toBe(true);
    expect(appBox('liveplanner').checked).toBe(false);
    const flow = screen.getByRole('link', { name: 'Flow' });
    expect(flow.getAttribute('href')).toBe('https://livediagram.app/open/item-2');
    // The app's mark is its logo, the prism, in the app's accent: no letter.
    const mark = document.querySelector<HTMLElement>('[data-app-mark="livediagram"]')!;
    expect(mark.querySelector('svg')).toBeTruthy();
    // The accent dresses the glyph only: the screen-reader words keep the text colour (the dark contrast audit).
    expect(mark.querySelector('svg')!.parentElement!.style.color).toBe('rgb(14, 165, 233)');
    expect(mark.style.color).toBe('');
    expect(mark.querySelector('[aria-hidden]')?.textContent).toBe('');
    expect(document.querySelector('[data-app-mark="liveplanner"]')).toBeTruthy();
  });

  it('links an Inbox row to its app, item, tab and element', async () => {
    const index = createFakeIndex();
    index.inbox.actions.push({
      app: 'livedocuments',
      itemId: 'doc-1',
      itemTitle: 'Brief',
      itemTeamId: null,
      tabId: 'tab-2',
      tabName: 'Draft',
      elementId: 'el-3',
      actionId: 'a1',
      elementLabel: 'Intro',
      name: 'Review the intro',
      status: 'open',
      assigneeId: 'user_me',
      assignerId: 'user_you',
      teamId: null,
      description: '',
      assigneeName: null,
      assignerName: null,
      card: null,
      createdAt: 1,
      updatedAt: 2,
    });
    renderExplorer(index, { kind: 'inbox' }, { viewerId: 'user_me' });
    // The first row is read in the pane beside the list; its Open goes to the place.
    await screen.findByRole('option', { name: /Review the intro/ });
    const link = screen.getByRole('link', { name: 'Open in livedocuments' });
    expect(link.getAttribute('href')).toBe(
      'https://livedocuments.app/open/doc-1?tab=tab-2&el=el-3',
    );
    // The sidebar counts it.
    expect(screen.getByRole('treeitem', { name: 'Inbox (1)' })).toBeTruthy();
  });

  // Favourites were removed (one-explorer.md "Favourites removed"): no star in a row's menu or the sidebar.
  it('offers no Favourites in a row’s menu or the sidebar', async () => {
    const index = createFakeIndex({ items: [makeItem(1)] });
    renderExplorer(index, { kind: 'all' });
    await waitFor(() => expect(rows()).toHaveLength(1));
    fireEvent.click(screen.getByRole('button', { name: 'Menu for Item 1' }));
    await screen.findByRole('menuitem', { name: /Rename/ });
    expect(screen.queryByRole('menuitem', { name: /Favourites/ })).toBeNull();
    expect(screen.queryByRole('treeitem', { name: 'Favourites' })).toBeNull();
  });

  it('slides a trashed item out of the list, then offers Undo', async () => {
    const index = createFakeIndex({ items: [makeItem(1), makeItem(2)] });
    renderExplorer(index, { kind: 'all' });
    await waitFor(() => expect(rows()).toHaveLength(2));
    fireEvent.click(screen.getByRole('button', { name: 'Menu for Item 1' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Delete Plan' }));
    // Its exit plays first (160 ms), then it leaves the list.
    expect(document.querySelector('.lw-row-out')).toBeTruthy();
    await waitFor(() => expect(rows()).toHaveLength(1));
    fireEvent.click(await screen.findByRole('button', { name: 'Undo' }));
    await waitFor(() => expect(rows()).toHaveLength(2));
    expect(index.count('restoreItem')).toBe(1);
  });

  it("names an item's own kind on Delete, whatever app the Explorer is in", async () => {
    const index = createFakeIndex({
      items: [makeItem(1, { app: 'livediagram', kind: 'canvas' }), makeItem(2)],
    });
    renderExplorer(index, { kind: 'all' });
    await waitFor(() => expect(rows()).toHaveLength(2));
    fireEvent.click(screen.getByRole('button', { name: 'Menu for Item 1' }));
    expect(await screen.findByRole('menuitem', { name: 'Delete Canvas' })).toBeTruthy();
    expect(screen.queryByRole('menuitem', { name: 'Delete Plan' })).toBeNull();
  });

  it('lays a list out as cards until the person picks another layout', async () => {
    localStorage.removeItem('liveworkspace:explorer-view-mode');
    const index = createFakeIndex({ items: [makeItem(1)] });
    renderExplorer(index, { kind: 'all' });
    await waitFor(() => expect(document.querySelector('[data-item-card="item-1"]')).toBeTruthy());
    expect(rows()).toHaveLength(0);
    expect(screen.getByRole('button', { name: 'Card view' }).getAttribute('aria-pressed')).toBe(
      'true',
    );
  });

  it('narrows every list to the app with the header’s picker, and All Apps lists every app’s again', async () => {
    const index = createFakeIndex({
      items: [makeItem(1), makeItem(2, { app: 'livediagram', kind: 'canvas', title: 'Flow' })],
    });
    renderExplorer(index, { kind: 'all' });
    await waitFor(() => expect(rows()).toHaveLength(2));
    const lastList = () => index.calls.filter((c) => c.method === 'listItems').at(-1)!.args[0];

    await openWhichApps();
    fireEvent.click(appBox('liveplanner'));
    await waitFor(() => expect(rows()).toHaveLength(1));
    expect(lastList()).toMatchObject({ app: 'liveplanner' });
    expect(screen.queryByRole('link', { name: 'Flow' })).toBeNull();
    expect(appBox('liveplanner').checked).toBe(true);
    expect(window.location.search).toBe('?apps=liveplanner');

    fireEvent.click(appBox(/^All Apps/));
    await waitFor(() => expect(rows()).toHaveLength(2));
    expect(lastList()).not.toHaveProperty('app');
    expect(window.location.search).toBe('');
    expect(await screen.findByRole('link', { name: 'Flow' })).toBeTruthy();
  });

  // Work Tracker 2051: an app's landing page opens the Explorer with `?apps=<app>&from=<app>`, an editor with `?from=`
  // alone. The first starts on the app, the second on All Apps, and neither leaves anything behind for the next visit.
  it('starts on the app from its landing page and on All Apps from an editor, keeping neither', async () => {
    const index = createFakeIndex({
      items: [makeItem(1), makeItem(2, { app: 'livediagram', kind: 'canvas', title: 'Flow' })],
    });
    const stored = { ...localStorage };
    window.history.replaceState(null, '', '/explorer/home?apps=livediagram&from=livediagram');
    const landing = renderExplorer(index, { kind: 'all' });
    await waitFor(() => expect(rows()).toHaveLength(1));
    expect(await screen.findByRole('link', { name: 'Flow' })).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Which apps: livediagram/ })).toBeTruthy();
    // Only where it starts: All Apps is a tick away, and the address drops the app.
    await openWhichApps();
    fireEvent.click(appBox(/^All Apps/));
    await waitFor(() => expect(rows()).toHaveLength(2));
    expect(window.location.search).toBe('?from=livediagram');
    landing.unmount();

    // From an editor (its Open Explorer, logo or account menu): `?from=` names the app but filters nothing.
    window.history.replaceState(null, '', '/explorer?from=livediagram');
    renderExplorer(index, { kind: 'all' });
    await waitFor(() => expect(rows()).toHaveLength(2));
    expect(screen.getByRole('button', { name: 'Which apps: All Apps' })).toBeTruthy();
    // Nothing of the landing page's start was saved in this browser.
    expect({ ...localStorage }).toEqual(stored);
    window.history.replaceState(null, '', '/');
  });

  it('shows several apps at once, asking the index for just those', async () => {
    const index = createFakeIndex({
      items: [
        makeItem(1),
        makeItem(2, { app: 'livediagram', kind: 'canvas', title: 'Flow' }),
        makeItem(3, { app: 'livedocuments', kind: 'document', title: 'Brief' }),
      ],
    });
    renderExplorer(index, { kind: 'all' });
    await waitFor(() => expect(rows()).toHaveLength(3));
    await openWhichApps();
    fireEvent.click(appBox('liveplanner'));
    fireEvent.click(appBox('livediagram'));
    await waitFor(() => expect(rows()).toHaveLength(2));
    const last = index.calls.filter((c) => c.method === 'listItems').at(-1)!.args[0];
    expect(last).not.toHaveProperty('app');
    expect(last).toMatchObject({ apps: ['livediagram', 'liveplanner'] });
    expect(screen.queryByRole('link', { name: 'Brief' })).toBeNull();
    expect(window.location.search).toBe('?apps=livediagram%2Cliveplanner');
    expect(screen.getByRole('button', { name: 'Which apps: 2 Apps' })).toBeTruthy();
  });

  it('keeps the choice while moving between pages, and offers the picker in no app too', async () => {
    const index = createFakeIndex({
      items: [makeItem(1), makeItem(2, { app: 'livediagram', kind: 'canvas', title: 'Flow' })],
    });
    const { rerender, onNavigate, onCreate, unmount } = renderExplorer(index, { kind: 'all' });
    await waitFor(() => expect(rows()).toHaveLength(2));
    await openWhichApps();
    fireEvent.click(appBox('liveplanner'));
    await waitFor(() => expect(rows()).toHaveLength(1));
    rerender(
      <Explorer
        app="liveplanner"
        client={index.client}
        view={{ kind: 'recent' }}
        onNavigate={onNavigate}
        itemHref={itemHref}
        onCreate={onCreate}
      />,
    );
    await waitFor(() =>
      expect(index.calls.filter((c) => c.method === 'listItems').at(-1)!.args[0]).toMatchObject({
        view: 'recent',
        app: 'liveplanner',
      }),
    );
    // The page a link leads to names the choice, so it stands there after a reload, and going back and forward.
    onNavigate.mockClear();
    const myWork = within(screen.getByRole('navigation', { name: 'Sections' })).getByRole(
      'treeitem',
      { name: /^My Work/ },
    );
    fireEvent.keyDown(myWork, { key: 'Enter' });
    expect(onNavigate).toHaveBeenLastCalledWith({ kind: 'all' }, '/explorer/all?apps=liveplanner');
    unmount();
    // In no app the picker is there too (one Explorer, on liveworkspace.app), on All Apps when the address names none.
    window.history.replaceState(null, '', '/');
    renderExplorer(index, { kind: 'all' }, { inApp: false });
    await waitFor(() => expect(rows()).toHaveLength(2));
    expect(screen.getByRole('button', { name: 'Which apps: All Apps' })).toBeTruthy();
  });

  it('offers New Folder only where folders live, and New with New Project elsewhere', async () => {
    renderExplorer(createFakeIndex(), { kind: 'recent' });
    await openCreate();
    const menu = await screen.findByRole('menu', { name: 'Create' });
    const items = within(menu).getAllByRole('menuitem');
    expect(items.map(accessibleName)).toEqual(['New Plan', 'New Project']);
    // Made from Recent, it lands at My Work's top.
    expect(describedBy(items[0]!)).toBe('Saved to My Work');
  });

  it('keeps Shared With Me to one list, with no layout toggle', async () => {
    renderExplorer(createFakeIndex(), { kind: 'shared' });
    await screen.findByText('Nothing shared with you yet');
    expect(screen.queryByRole('group', { name: 'View mode' })).toBeNull();
    expect(screen.queryByRole('button', { name: /^New / })).toBeNull();
  });

  it('lists My Work’s Trash alone, with Restore and Delete Forever', async () => {
    pinned();
    const index = createFakeIndex({
      items: [
        makeItem(1, { trashedAt: Date.now(), trashReason: 'deleted' }),
        makeItem(2, { trashedAt: Date.now(), trashReason: 'deleted', teamId: 'team_1' }),
      ],
    });
    renderExplorer(index, { kind: 'trash' }, { teams: [{ id: 'team_1', name: 'Design' }] });
    expect(await screen.findByRole('heading', { name: 'My Work' })).toBeTruthy();
    // The space's name is there before its rows are read.
    expect(await screen.findByText(/^Deleted (\d|[A-Z][a-z]{2} \d)/)).toBeTruthy();
    // One space's Trash: the team's item is in the team's, read with My Work's own scope.
    expect(document.querySelector('[data-trash-row="item-2"]')).toBeNull();
    expect(index.calls.find((c) => c.method === 'listTrash')?.args[0]).toMatchObject({
      team: 'personal',
    });
    // Its days left as a meter and words, slate while it has time; the band counts it.
    const meter = document.querySelector<HTMLElement>('[data-days-left]')!;
    expect(meter.textContent).toBe('Deletes in 30 days');
    expect(meter.hasAttribute('data-days-soon')).toBe(false);
    expect(document.querySelector('[data-trash-intro]')?.textContent).toContain('1 file');
    expect(document.querySelector('[data-trash-intro]')?.textContent).not.toContain('this week');
    // The menu's words, and the name after them (the accessible name starts with what the button shows).
    expect(screen.getByRole('button', { name: 'Delete Forever: Item 1' }).textContent).toBe(
      'Delete Forever',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Restore Item 1' }));
    await waitFor(() => expect(index.count('restoreItem')).toBe(1));
  });

  // Work Tracker 1492: the Trash says what leaves soon, in amber, and counts it in its band.
  it('marks what is leaving soon, and counts it', async () => {
    pinned();
    const day = 24 * 60 * 60 * 1000;
    const index = createFakeIndex({
      items: [
        makeItem(1, { trashedAt: Date.now() - 25 * day, trashReason: 'deleted' }),
        makeItem(2, { trashedAt: Date.now() - 31 * day, trashReason: 'empty' }),
        makeItem(3, { trashedAt: Date.now(), trashReason: 'deleted' }),
      ],
    });
    renderExplorer(index, { kind: 'trash' });
    await screen.findByRole('heading', { name: 'My Work' });
    await waitFor(() => expect(document.querySelectorAll('[data-days-left]')).toHaveLength(3));
    const meters = [...document.querySelectorAll<HTMLElement>('[data-days-left]')];
    const of = (n: string) => meters.find((m) => m.closest(`[data-trash-row="item-${n}"]`))!;
    expect(of('1').textContent).toBe('Deletes in 5 days');
    expect(of('1').hasAttribute('data-days-soon')).toBe(true);
    expect(of('2').textContent).toBe('Removed at the next clean-up');
    expect(screen.getByText(/because it was empty/)).toBeTruthy();
    expect(of('3').hasAttribute('data-days-soon')).toBe(false);
    const intro = document.querySelector('[data-trash-intro]')!;
    expect(intro.textContent).toContain('3 files');
    expect(intro.textContent).toContain('2 leaving soon');
    expect(
      within(document.querySelector<HTMLElement>('[data-trash-group="mine"]')!).getByText('3'),
    ).toBeTruthy();
    // The Trash runs the pane's whole width: no cap, and its rows stand in two columns from an 80rem list and three
    // from 130rem, so a wide screen shows more of them (Work Tracker 1913).
    const group = document.querySelector('[data-trash-group="mine"]')!;
    expect(group.parentElement!.className).not.toMatch(/max-w/);
    // The rule is the one a team's People uses (ROW_COLUMNS, Work Tracker 1997), sized by the list's own frame.
    const rowList = group.querySelector('[data-trash-rows]')!;
    expect(rowList.className.split(' ')).toEqual(
      expect.arrayContaining(['@[80rem]/rows:grid-cols-2', '@[130rem]/rows:grid-cols-3']),
    );
    expect(rowList.parentElement!.className.split(' ')).toContain('@container/rows');
    // Delete Forever asks first, then deletes for good.
    fireEvent.click(screen.getByRole('button', { name: 'Delete Forever: Item 3' }));
    const confirm = await screen.findByRole('dialog');
    fireEvent.click(within(confirm).getByRole('button', { name: 'Delete permanently' }));
    await waitFor(() => expect(index.count('deleteItem')).toBe(1));
  });

  it('keeps the Trash counts partial when the next page fails, with Try Again in place of Show more', async () => {
    const index = createFakeIndex({
      items: Array.from({ length: 210 }, (_, i) =>
        makeItem(i + 1, { trashedAt: Date.now(), trashReason: 'deleted' }),
      ),
    });
    renderExplorer(index, { kind: 'trash' });
    const more = await screen.findByRole('button', { name: 'Show more' });
    more.focus();
    index.fail.set('listTrash', new IndexError(500, 'unknown'));
    fireEvent.click(more);
    await screen.findByText('Couldn’t load the rest of this list.');
    expect(screen.queryByRole('button', { name: 'Show more' })).toBeNull();
    // The button went with the keyboard on it: it is on the last row now, never the page's body.
    expect(document.activeElement?.closest('[data-trash-row]')).toBe(
      [...document.querySelectorAll('[data-trash-row]')].at(-1),
    );
    const shown = document.querySelectorAll('[data-trash-row]').length;
    expect(document.querySelector('[data-trash-intro]')!.textContent).toContain(`${shown}+ `);
    expect(
      within(document.querySelector<HTMLElement>('[data-trash-group="mine"]')!).queryByText(
        String(shown),
      ),
    ).toBeNull();
  });

  it('empties one space’s Trash of every app’s items, the team’s too', async () => {
    const at = Date.now();
    const index = createFakeIndex({
      items: [
        makeItem(1, { trashedAt: at, trashReason: 'deleted' }),
        makeItem(2, { trashedAt: at, trashReason: 'deleted', teamId: 'team_1' }),
      ],
    });
    const { rerender } = renderExplorer(
      index,
      { kind: 'trash' },
      { teams: [{ id: 'team_1', name: 'Design' }] },
    );
    await screen.findByRole('heading', { name: 'My Work' });
    fireEvent.click(await screen.findByRole('button', { name: 'Empty Trash: My Work' }));
    const confirm = screen.getByRole('dialog');
    expect(within(confirm).getByText(/Everything in your Trash is deleted for good/)).toBeTruthy();
    await act(async () => {
      fireEvent.click(within(confirm).getByRole('button', { name: 'Empty Trash' }));
    });
    expect(index.calls.find((c) => c.method === 'emptyTrash')?.args).toEqual([{}]);
    // The team's own Trash, in its Library.
    rerender(
      <Explorer
        app="liveplanner"
        client={index.client}
        view={{ kind: 'trash', team: 'team_1' }}
        onNavigate={vi.fn()}
        itemHref={itemHref}
        onCreate={vi.fn()}
        teams={[{ id: 'team_1', name: 'Design' }]}
      />,
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Empty Trash: Design' }));
    expect(
      screen.getByText(/Design’s Trash is deleted for good, for everyone in the space/),
    ).toBeTruthy();
    await act(async () => {
      fireEvent.click(
        within(screen.getByRole('dialog')).getByRole('button', { name: 'Empty Trash' }),
      );
    });
    expect(index.calls.filter((c) => c.method === 'emptyTrash')[1]?.args).toEqual([
      { team: 'team_1' },
    ]);
  });

  it('draws a team’s Trash as its page’s Trash tab, and is the not-found card for a team the person is not in', async () => {
    const index = createFakeIndex({
      items: [makeItem(2, { trashedAt: Date.now(), trashReason: 'deleted', teamId: 'team_1' })],
    });
    const teams = [{ id: 'team_1', name: 'Design' }];
    const { onNavigate, unmount } = renderExplorer(
      index,
      { kind: 'trash', team: 'team_1' },
      { teams },
    );
    await waitFor(() => expect(document.querySelector('[data-trash-row="item-2"]')).toBeTruthy());
    expect(index.calls.find((c) => c.method === 'listTrash')?.args[0]).toMatchObject({
      team: 'team_1',
    });
    // The team's page, on its Trash tab: no Back, the tabs lead to the rest of the team.
    expect(screen.queryByRole('button', { name: 'Back' })).toBeNull();
    const trash = await screen.findByRole('tab', { name: 'Trash' });
    expect(trash.getAttribute('aria-selected')).toBe('true');
    fireEvent.click(screen.getByRole('tab', { name: /Files/ }));
    expect(onNavigate).toHaveBeenLastCalledWith(
      { kind: 'team', id: 'team_1', tab: 'files' },
      '/explorer/team?id=team_1&tab=files',
    );
    unmount();
    renderExplorer(index, { kind: 'trash', team: 'elsewhere' }, { teams });
    expect(await screen.findByText('Team not found')).toBeTruthy();
  });

  it('shows a Help button where the host has an article for the view', async () => {
    renderExplorer(createFakeIndex(), { kind: 'all' }, { helpHref: (v) => `/help/${v.kind}` });
    const help = await screen.findByRole('link', { name: 'Help' });
    expect(help.getAttribute('href')).toBe('/help/all');
  });

  it('offers the Undo for an item the host trashed on the way in, once, restoring it and re-reading the lists', async () => {
    const item = makeItem(1, { trashedAt: 10, trashReason: 'deleted' });
    const index = createFakeIndex({ items: [item] });
    const trashed = { id: item.id, title: 'Roadmap' };
    const { rerender } = renderExplorer(index, { kind: 'all' }, { trashedOnArrival: trashed });
    const listsBefore = index.count('listItems');
    // The Trash tab's count was read after the editor's delete, so it holds the item.
    noteTrashCount(index.client, '', 1);
    fireEvent.click(await screen.findByRole('button', { name: 'Undo' }));
    await waitFor(() => expect(index.count('restoreItem')).toBe(1));
    await screen.findByText('“\u2068Roadmap\u2069” restored.');
    // Out of the Trash, so its tab goes, as after the Explorer's own Restore.
    expect(trashCountOf(index.client, '')).toBe(0);
    await waitFor(() => expect(index.count('listItems')).toBeGreaterThan(listsBefore));
    rerender(
      <Explorer
        app="liveplanner"
        client={index.client}
        view={{ kind: 'all' }}
        onNavigate={vi.fn()}
        itemHref={itemHref}
        onCreate={vi.fn()}
        trashedOnArrival={trashed}
      />,
    );
    // The answered toast plays its exit, then is gone for good: the rerender does not offer it again.
    await waitFor(() =>
      expect(screen.queryAllByText('Moved “\u2068Roadmap\u2069” to the Trash.')).toHaveLength(0),
    );
  });

  it('says once that the item the host archived on the way in went to Archived, with no Undo', async () => {
    const index = createFakeIndex({ items: [] });
    const archived = { id: 'item-1', title: 'Roadmap' };
    const { rerender } = renderExplorer(index, { kind: 'all' }, { archivedOnArrival: archived });
    expect(await screen.findByText('Moved “⁨Roadmap⁩” to Archived.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
    rerender(
      <Explorer
        app="liveplanner"
        client={index.client}
        view={{ kind: 'all' }}
        onNavigate={vi.fn()}
        itemHref={itemHref}
        onCreate={vi.fn()}
        archivedOnArrival={archived}
      />,
    );
    expect(screen.getAllByText('Moved “⁨Roadmap⁩” to Archived.')).toHaveLength(1);
  });

  it('names an untitled one Untitled', async () => {
    renderExplorer(
      createFakeIndex({ items: [] }),
      { kind: 'all' },
      { archivedOnArrival: { id: 'item-1', title: null } },
    );
    expect(await screen.findByText('Moved “⁨Untitled⁩” to Archived.')).toBeTruthy();
  });
});

export type { Item };
