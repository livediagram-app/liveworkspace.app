import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createFakeIndex } from '../test/fakeClient';
import type { ExplorerView } from '../views';
import { Explorer, type ExplorerProps } from './Explorer';
import { tileTint } from './NewChoices';

// Work Tracker 1678: every New and Create menu is one list of full-width rows (an app's tinted tile with its logo, the
// name over a line), New Folder on a slate tile, then New Project as one row, in every place the menu opens.

const itemHref: ExplorerProps['itemHref'] = (item) => `https://${item.app}.app/open/${item.id}`;

function renderExplorer(view: ExplorerView, over: Partial<ExplorerProps> = {}) {
  const onCreate = vi.fn();
  const index = createFakeIndex({
    folders: [
      {
        id: 'fp',
        name: 'Mine',
        parentId: null,
        teamId: null,
        ownerId: 'u',
        createdAt: 1,
        updatedAt: 1,
      },
      {
        id: 'ft',
        name: 'Roadmaps',
        parentId: null,
        teamId: 'team1',
        ownerId: 'u',
        createdAt: 1,
        updatedAt: 1,
      },
    ],
  });
  render(
    <Explorer
      app="liveplanner"
      client={index.client}
      view={view}
      onNavigate={vi.fn()}
      itemHref={itemHref}
      onCreate={onCreate}
      teams={[{ id: 'team1', name: 'Team One' }]}
      {...over}
    />,
  );
  return { onCreate, index };
}

const byIds = (el: Element, attr: string) =>
  (el.getAttribute(attr) ?? '')
    .split(' ')
    .map((id) => document.getElementById(id)?.textContent ?? '')
    .join(' ');
const rowsOf = (menu: HTMLElement) =>
  within(menu)
    .getAllByRole('menuitem')
    .map((m) => [byIds(m, 'aria-labelledby'), byIds(m, 'aria-describedby')]);

// Once the pane has settled: an empty place drops its chips' row as it loads (one-explorer.md, owner 2026-12-12), so
// the toolbar is laid again and a button found during the load is no longer the one on the page.
async function openCreate(name = 'Create') {
  await waitFor(() => {
    if (!screen.queryByRole('menu', { name: 'Create' }))
      fireEvent.click(screen.getByRole('button', { name }));
    expect(screen.getByRole('menu', { name: 'Create' })).toBeTruthy();
  });
  return screen.getByRole('menu', { name: 'Create' });
}

function stubPhone(phone: boolean) {
  const mql = (query: string) => ({
    matches: phone && query.includes('max-width: 639px'),
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  });
  vi.stubGlobal('matchMedia', mql);
  window.matchMedia = mql as unknown as typeof window.matchMedia;
}

beforeEach(() => localStorage.setItem('liveworkspace:explorer-view-mode', 'details'));
afterEach(() => {
  vi.unstubAllGlobals();
  // @ts-expect-error jsdom has none; a test that stubbed it takes it away again.
  delete window.matchMedia;
});

describe('the New menu’s rows', () => {
  it('says what each option makes at My Work, its rows full width and tinted, New Project last', async () => {
    renderExplorer({ kind: 'all' });
    const menu = await openCreate();
    expect(rowsOf(menu)).toEqual([
      ['New Plan', 'Boards, sheets and forms'],
      ['New Folder', 'Keep files together'],
      ['New Project', 'Connected files across many apps'],
    ]);
    // A 280 px card, never the old two-across tiles.
    expect(menu.className).toContain('w-70');
    expect(menu.querySelector('.grid-cols-2:not([data-kit-grid])')).toBeNull();
    const plan = within(menu).getByRole('menuitem', { name: 'New Plan' });
    expect(plan.className).toContain('w-full');
    const tile = plan.querySelector('[data-app-tile="liveplanner"]') as HTMLElement;
    expect(tile.className).toContain('size-8');
    expect(tile.style.getPropertyValue('--tile')).toContain('10%');
    expect(tile.querySelector('svg')).toBeTruthy();
    const folder = within(menu).getByRole('menuitem', { name: 'New Folder' });
    expect(folder.querySelector('[data-folder-tile]')!.className).toContain('bg-slate-500/10');
    // A hairline, then New Project with the kit's four logos two by two.
    expect(menu.querySelector('[role="separator"]')).toBeTruthy();
    const project = within(menu).getByRole('menuitem', { name: 'New Project' });
    expect(project.getAttribute('href')).toMatch(/\/kits$/);
    expect(project.querySelectorAll('[data-kit-grid] [data-kit-app]')).toHaveLength(4);
  });

  it('says where it lands inside a folder, in a team and in a team’s folder', async () => {
    const first = renderExplorer({ kind: 'folder', id: 'f9' });
    expect(rowsOf(await openCreate())).toEqual([
      ['New Plan', 'Boards, sheets and forms'],
      ['New Subfolder', 'Inside this folder'],
      ['New Project', 'Connected files across many apps'],
    ]);
    fireEvent.click(screen.getByRole('menuitem', { name: 'New Plan' }));
    expect(first.onCreate).toHaveBeenCalledWith({ folderId: 'f9', teamId: null });
    // Choosing closes the menu.
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
  });

  it('says a team’s New is shared with it, and its folder seen by everyone in it', async () => {
    renderExplorer({ kind: 'team', id: 'team1', tab: 'files' });
    // A team's Files tab names its button New; the menu is Create, as everywhere.
    fireEvent.click(await screen.findByRole('button', { name: 'New' }));
    const menu = await screen.findByRole('menu', { name: 'Create' });
    expect(rowsOf(menu)).toEqual([
      ['New Plan', 'Shared with everyone in the space'],
      ['New Folder', 'A folder everyone in the space sees'],
      ['New Project', 'Connected files across many apps'],
    ]);
  });

  it('offers every app in no app, each with its own line wherever it opens', async () => {
    const newApps = [
      'livediagram',
      'liveplanner',
      'livedocuments',
      'livedesign',
      'livehuddle',
      'liveknowledge',
    ] as const;
    const { onCreate } = renderExplorer({ kind: 'all' }, { newApps, inApp: false });
    const menu = await openCreate();
    expect(rowsOf(menu)).toEqual([
      ['New Canvas', 'Diagrams, flows and whiteboards'],
      ['New Plan', 'Boards, sheets and forms'],
      ['New Document', 'Decks, articles and infographics'],
      ['New Design', 'Graphics, photos and 3D'],
      ['Create a Space', 'Rooms for calls and huddles'],
      ['Start a Meeting', 'A video call grid, no Space to build'],
      ['New Knowledgebase', 'Pages your team can search'],
      ['New Folder', 'Keep files together'],
      ['New Project', 'Connected files across many apps'],
    ]);
    // Nothing truncates: not a long name, nor a line.
    expect(menu.querySelector('.truncate')).toBeNull();
    fireEvent.click(within(menu).getByRole('menuitem', { name: 'New Knowledgebase' }));
    expect(onCreate).toHaveBeenLastCalledWith({ folderId: null, teamId: null }, 'liveknowledge');
  });

  // livehuddle/docs/specs/012-collaboration/meetings.md "Starting a Meeting": its two create actions, the Space first.
  it('offers livehuddle’s Create a Space and Start a Meeting, handing the host the variant', async () => {
    const { onCreate } = renderExplorer({ kind: 'all' }, { app: 'livehuddle' });
    const menu = await openCreate();
    expect(rowsOf(menu).slice(0, 2)).toEqual([
      ['Create a Space', 'Rooms for calls and huddles'],
      ['Start a Meeting', 'A video call grid, no Space to build'],
    ]);
    fireEvent.click(within(menu).getByRole('menuitem', { name: 'Start a Meeting' }));
    expect(onCreate).toHaveBeenLastCalledWith(
      { folderId: null, teamId: null },
      undefined,
      'meeting',
    );
    fireEvent.click((await openCreate()).querySelector('[data-create-row="livehuddle"]')!);
    expect(onCreate).toHaveBeenLastCalledWith({ folderId: null, teamId: null });
  });

  it('draws an empty folder’s New as the same rows, New Subfolder making the folder', async () => {
    const { index } = renderExplorer({ kind: 'folder', id: 'fp' });
    expect(await screen.findByText('This folder is empty')).toBeTruthy();
    const pane = document.querySelector('[data-explorer-view="folder"]') as HTMLElement;
    fireEvent.click(within(pane).getByRole('button', { name: 'New' }));
    const menu = await screen.findByRole('menu', { name: 'New' });
    expect(rowsOf(menu)).toEqual([
      ['New Plan', 'Boards, sheets and forms'],
      ['New Subfolder', 'Inside this folder'],
      ['New Project', 'Connected files across many apps'],
    ]);
    fireEvent.click(within(menu).getByRole('menuitem', { name: 'New Subfolder' }));
    await waitFor(() =>
      expect(index.calls.find((c) => c.method === 'createFolder')?.args[0]).toMatchObject({
        parentId: 'fp',
        teamId: null,
      }),
    );
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('opens Home’s New in no app on every app’s rows, with no folder', async () => {
    const newApps = ['livediagram', 'liveplanner'] as const;
    const { onCreate } = renderExplorer({ kind: 'home' }, { newApps, inApp: false });
    const hero = await waitFor(() => {
      const el = document.querySelector('[data-home-hero]');
      if (!el) throw new Error('no hero yet');
      return el as HTMLElement;
    });
    fireEvent.click(within(hero).getByRole('button', { name: 'New' }));
    const menu = await screen.findByRole('menu', { name: 'New' });
    expect(rowsOf(menu)).toEqual([
      ['New Canvas', 'Diagrams, flows and whiteboards'],
      ['New Plan', 'Boards, sheets and forms'],
      ['New Project', 'Connected files across many apps'],
    ]);
    fireEvent.click(within(menu).getByRole('menuitem', { name: 'New Canvas' }));
    expect(onCreate).toHaveBeenLastCalledWith({ folderId: null, teamId: null }, 'livediagram');
  });

  it('moves through every row with the arrow keys, New Project included', async () => {
    renderExplorer({ kind: 'all' });
    const menu = await openCreate();
    const [plan, folder, project] = within(menu).getAllByRole('menuitem');
    await waitFor(() => expect(document.activeElement).toBe(plan));
    fireEvent.keyDown(menu, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(folder);
    fireEvent.keyDown(menu, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(project);
    fireEvent.keyDown(menu, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(plan);
    fireEvent.keyDown(menu, { key: 'ArrowUp' });
    expect(document.activeElement).toBe(project);
    // Every row shows where focus is: the wash and a ring.
    expect(plan!.className).toContain('focus-visible:ring-2');
    expect(plan!.className).toContain('active:hover:bg-slate-200/80');
  });

  it('rises as a bottom sheet on a phone, named, its rows 52 px, and a tap on the page closes it', async () => {
    stubPhone(true);
    renderExplorer({ kind: 'folder', id: 'f9' });
    const menu = await openCreate();
    expect(menu.hasAttribute('data-menu-sheet')).toBe(true);
    expect(menu.className).toContain('bottom-0');
    expect(menu.textContent).toContain('Create');
    const row = within(menu).getByRole('menuitem', { name: 'New Plan' });
    expect(row.className).toContain('max-sm:py-2.5');
    // The tap on the dimmed page closes the sheet on its click, so nothing under it is pressed.
    const scrim = document.querySelector('[data-menu-scrim]') as HTMLElement;
    fireEvent.pointerDown(scrim);
    expect(screen.getByRole('menu')).toBeTruthy();
    fireEvent.click(scrim);
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
  });

  it('keeps an anchored menu on a wide screen, closed by a resize there and not by one on a phone', async () => {
    stubPhone(false);
    renderExplorer({ kind: 'all' });
    const menu = await openCreate();
    expect(menu.hasAttribute('data-menu-sheet')).toBe(false);
    expect(document.querySelector('[data-menu-scrim]')).toBeNull();
    fireEvent(window, new Event('resize'));
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
  });

  it('keeps a phone’s sheet open through a resize', async () => {
    stubPhone(true);
    renderExplorer({ kind: 'all' });
    await openCreate();
    fireEvent(window, new Event('resize'));
    expect(screen.getByRole('menu')).toBeTruthy();
  });
});

// Work Tracker 1784: every empty state's New is the Create menu, "New" with a chevron, opening the header's Create's
// own rows wherever it is, never one press that makes the default app's kind.
const EVERY_APP = [
  'livediagram',
  'liveplanner',
  'livedocuments',
  'livedesign',
  'livehuddle',
  'liveknowledge',
] as const;

async function emptyNew() {
  const empty = await waitFor(() => {
    const el = document.querySelector<HTMLElement>('[data-empty-state]');
    if (!el) throw new Error('no empty state yet');
    return el;
  });
  return within(empty).getByRole('button', { name: 'New' });
}

async function rowsOfEmptyNew() {
  const button = await emptyNew();
  expect(button.getAttribute('aria-haspopup')).toBe('menu');
  expect(button.textContent).toBe('New');
  // The chevron says it opens a menu.
  expect(button.querySelectorAll('svg')).toHaveLength(2);
  fireEvent.click(button);
  const menu = await screen.findByRole('menu', { name: 'New' });
  const rows = rowsOf(menu);
  fireEvent.keyDown(menu, { key: 'Escape' });
  await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
  return rows;
}

describe('an empty state’s New (Work Tracker 1784)', () => {
  it('opens the Create menu’s every-app rows on an empty Files tab in no app, the same list, order and groups', async () => {
    const { onCreate } = renderExplorer(
      { kind: 'all' },
      { newApps: EVERY_APP, inApp: false, client: createFakeIndex({}).client },
    );
    expect(await screen.findByText('No files yet')).toBeTruthy();
    const fromEmpty = await rowsOfEmptyNew();
    expect(fromEmpty).toEqual([
      ['New Canvas', 'Diagrams, flows and whiteboards'],
      ['New Plan', 'Boards, sheets and forms'],
      ['New Document', 'Decks, articles and infographics'],
      ['New Design', 'Graphics, photos and 3D'],
      ['Create a Space', 'Rooms for calls and huddles'],
      ['Start a Meeting', 'A video call grid, no Space to build'],
      ['New Knowledgebase', 'Pages your team can search'],
      ['New Folder', 'Keep files together'],
      ['New Project', 'Connected files across many apps'],
    ]);
    expect(rowsOf(await openCreate())).toEqual(fromEmpty);
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
    // Picking an app makes that app's kind, never the default one.
    fireEvent.click(await emptyNew());
    fireEvent.click(await screen.findByRole('menuitem', { name: 'New Document' }));
    expect(onCreate).toHaveBeenLastCalledWith({ folderId: null, teamId: null }, 'livedocuments');
  });

  it('matches an app’s own Create menu in its Explorer, New Folder included', async () => {
    const { onCreate } = renderExplorer({ kind: 'all' }, { client: createFakeIndex({}).client });
    expect(await screen.findByText('No files yet')).toBeTruthy();
    const fromEmpty = await rowsOfEmptyNew();
    expect(fromEmpty).toEqual([
      ['New Plan', 'Boards, sheets and forms'],
      ['New Folder', 'Keep files together'],
      ['New Project', 'Connected files across many apps'],
    ]);
    expect(rowsOf(await openCreate())).toEqual(fromEmpty);
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
    fireEvent.click(await emptyNew());
    fireEvent.click(await screen.findByRole('menuitem', { name: 'New Plan' }));
    expect(onCreate).toHaveBeenLastCalledWith({ folderId: null, teamId: null });
  });

  it('leaves New Folder out where the header’s Create does (Recent)', async () => {
    renderExplorer({ kind: 'recent' });
    expect(await screen.findByText('No recent files')).toBeTruthy();
    const fromEmpty = await rowsOfEmptyNew();
    expect(fromEmpty).toEqual([
      ['New Plan', 'Saved to My Work'],
      ['New Project', 'Connected files across many apps'],
    ]);
    expect(rowsOf(await openCreate())).toEqual(fromEmpty);
  });
});

describe('tileTint', () => {
  it('tints an app’s tile 10% in light and 18% in dark', () => {
    const tint = tileTint('livediagram') as Record<string, string>;
    expect(tint['--tile']).toMatch(/^color-mix\(in srgb, #[0-9a-f]{6} 10%, transparent\)$/i);
    expect(tint['--tile-dark']).toMatch(/ 18%, transparent\)$/);
  });
});
