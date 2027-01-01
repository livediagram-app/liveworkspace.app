// Offline as a Space (liveworkspace/docs/specs/004-index/one-explorer.md "Offline, a Space"): its row in the
// sidebar's Spaces group only while it holds something, its local folders (made, renamed, moved, deleted, nested),
// items moved in and out by the menu and by a drop, the view's back bar and folder cards, Sync keeping an item's
// place (in place, and the page's note), Home's tile and the phone's drawer. The host's items are read live from
// this browser's list, as every host's are (useThisBrowserList).
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { Folder } from '@liveworkspace/index-client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createFakeIndex, makeItem, type FakeIndex } from '../test/fakeClient';
import {
  createThisBrowserFolder,
  noteSyncPlace,
  readSyncPlaces,
  readThisBrowserStore,
  writeThisBrowserStore,
  type ThisBrowserFolder,
  type ThisBrowserItem,
} from '../this-browser';
import type { ExplorerView } from '../views';
import { Explorer } from './Explorer';
import { useThisBrowserList, type ThisBrowserHost } from './ThisBrowser';
import { sameNameFolder } from './this-browser-space/space';
import { FOLDERS_WAIT_MS } from './this-browser-space/SyncLocalDialog';
import { EXPANDED_KEY } from './sidebar/expansion';

const APP = 'liveplanner' as const;

const local = (n: number, extra: Partial<ThisBrowserItem> = {}): ThisBrowserItem => ({
  id: `item-${n}`,
  title: `Local ${n}`,
  createdAt: 1_000 + n,
  updatedAt: 2_000 + n,
  lastOpenedAt: null,
  trashedAt: null,
  ...extra,
});

const lf = (id: string, name: string, parentId: string | null = null): ThisBrowserFolder => ({
  id,
  name,
  parentId,
  createdAt: 1,
  updatedAt: 1,
});

const acct = (id: string, name: string, parentId: string | null = null): Folder => ({
  id,
  name,
  parentId,
  teamId: null,
  ownerId: 'user_me',
  createdAt: 1,
  updatedAt: 1,
});

type HostBits = Omit<ThisBrowserHost, 'items' | 'itemHref'>;

/** The Explorer with a host that reads this browser's list as it changes, as every app's does. */
function Live({
  index,
  view,
  onNavigate,
  bits,
}: {
  index: FakeIndex;
  view: ExplorerView;
  onNavigate: (v: ExplorerView) => void;
  bits: HostBits | null;
}) {
  const items = useThisBrowserList(bits ? APP : null);
  return (
    <Explorer
      app={APP}
      client={index.client}
      view={view}
      onNavigate={onNavigate}
      itemHref={(item) => `/project/${item.id}`}
      onCreate={() => {}}
      viewerId="user_me"
      heroHidden
      thisBrowser={bits ? { items, itemHref: (item) => `/project/${item.id}`, ...bits } : undefined}
    />
  );
}

function page(
  view: ExplorerView,
  { index = createFakeIndex(), bits = {} }: { index?: FakeIndex; bits?: HostBits | null } = {},
) {
  const onNavigate = vi.fn();
  const out = render(<Live index={index} view={view} onNavigate={onNavigate} bits={bits} />);
  return {
    onNavigate,
    index,
    rerender: (next: ExplorerView) =>
      out.rerender(<Live index={index} view={next} onNavigate={onNavigate} bits={bits} />),
  };
}

const sections = () => within(screen.getByRole('navigation', { name: 'Sections' }));
const spaces = () => within(sections().getByRole('tree', { name: 'Spaces' }));
const browserRow = () => spaces().queryByRole('treeitem', { name: /^Offline/ });

/** The element once it is there (waitFor retries only on a throw). */
async function found(selector: string): Promise<HTMLElement> {
  return waitFor(() => {
    const el = document.querySelector<HTMLElement>(selector);
    expect(el).toBeTruthy();
    return el!;
  });
}

function transfer() {
  const data = new Map<string, string>();
  return {
    get types() {
      return [...data.keys()];
    },
    setData: (type: string, value: string) => void data.set(type, value),
    getData: (type: string) => data.get(type) ?? '',
    effectAllowed: 'all',
    dropEffect: 'none',
  };
}

function dragOnto(source: Element, target: Element) {
  const dt = transfer();
  fireEvent.dragStart(source, { dataTransfer: dt });
  fireEvent.dragEnter(target, { dataTransfer: dt });
  fireEvent.dragOver(target, { dataTransfer: dt });
  fireEvent.drop(target, { dataTransfer: dt });
  fireEvent.dragEnd(source, { dataTransfer: dt });
}

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem('liveworkspace:explorer-view-mode', 'card');
});
afterEach(cleanup);

describe('the Space in the sidebar', () => {
  it('shows in Spaces only while this browser holds something, and goes when it empties', async () => {
    page({ kind: 'all' });
    await screen.findByRole('navigation', { name: 'Sections' });
    expect(browserRow()).toBeNull();
    act(() => void writeThisBrowserStore(APP, { items: [local(1)], folders: [] }));
    const row = await waitFor(() => {
      const found = browserRow();
      expect(found).toBeTruthy();
      return found!;
    });
    expect(row.getAttribute('aria-label')).toBe('Offline (1 kept Offline)');
    // After My Work, in the Spaces group, not under More.
    const labels = [...spaces().getAllByRole('treeitem')].map((r) =>
      r.getAttribute('data-tree-label'),
    );
    expect(labels.indexOf('Offline')).toBeGreaterThan(labels.indexOf('My Work'));
    expect(
      within(screen.getByRole('tree', { name: 'More' })).queryByRole('treeitem', {
        name: /Offline/,
      }),
    ).toBeNull();
    act(() => void writeThisBrowserStore(APP, { items: [], folders: [] }));
    await waitFor(() => expect(browserRow()).toBeNull());
  });

  it('shows for a folder alone, with no count, and never without a host (liveworkspace.app)', async () => {
    writeThisBrowserStore(APP, { items: [], folders: [lf('a', 'Trips')] });
    page({ kind: 'all' });
    await waitFor(() => expect(browserRow()?.getAttribute('aria-label')).toBe('Offline'));
    cleanup();
    page({ kind: 'all' }, { bits: null });
    await screen.findByRole('navigation', { name: 'Sections' });
    expect(browserRow()).toBeNull();
  });

  // liveworkspace.app, listing the pointers the apps send (one-explorer.md "Offline on liveworkspace.app"): its row
  // leads to Offline, with no menu, folders or drops of its own (the folders are the app's).
  it('shows the pointers with no menu or folders of their own, and leads to Offline', async () => {
    writeThisBrowserStore(APP, { items: [local(1)], folders: [lf('a', 'Trips')] });
    const { onNavigate } = page({ kind: 'all' }, { bits: { elsewhere: true } });
    const row = await waitFor(() => browserRow()!);
    expect(row.getAttribute('aria-label')).toBe('Offline (1 kept Offline)');
    expect(within(row).queryByRole('button', { name: 'Menu for Offline' })).toBeNull();
    expect(within(row).queryByRole('button', { name: 'Expand Offline' })).toBeNull();
    expect(spaces().queryByRole('treeitem', { name: 'Trips' })).toBeNull();
    fireEvent.click(within(row).getAllByRole('button')[0] ?? row);
    await waitFor(() =>
      expect(onNavigate).toHaveBeenCalledWith({ kind: 'offline' }, expect.anything()),
    );
  });

  // Offline's rows on liveworkspace.app: the host's verbs (the app's action page), and another browser's item shown
  // but not opened.
  it('lists the pointers flat, with the host’s verbs, and another browser’s not opened', async () => {
    writeThisBrowserStore(APP, { items: [local(1), local(2)], folders: [] });
    const bits = {
      elsewhere: true,
      appOf: () => 'livediagram' as const,
      unavailable: (i: ThisBrowserItem) =>
        i.id === 'item-2' ? 'Offline on another browser' : null,
      remove: vi.fn(),
      archive: vi.fn(),
      move: vi.fn(),
      syncHref: (i: ThisBrowserItem) => `/sync/${i.id}`,
    };
    page({ kind: 'offline' }, { bits });
    const here = await waitFor(() =>
      document.querySelector<HTMLElement>('[data-this-browser-row="item-1"]')!,
    );
    expect(
      within(here)
        .getByRole('link', { name: /^Local 1/ })
        .getAttribute('href'),
    ).toBe('/project/item-1');
    expect(
      within(here).getByRole('link', { name: 'Sync Canvas: Local 1' }).getAttribute('href'),
    ).toBe('/sync/item-1');
    fireEvent.click(within(here).getByRole('button', { name: 'Move to Folder: Local 1' }));
    expect(bits.move).toHaveBeenCalledWith(expect.objectContaining({ id: 'item-1' }));
    fireEvent.click(within(here).getByRole('button', { name: 'Move to Archived: Local 1' }));
    expect(bits.archive).toHaveBeenCalledWith(expect.objectContaining({ id: 'item-1' }));
    expect(within(here).getByRole('button', { name: 'Delete Local 1' })).toBeTruthy();
    const away = document.querySelector<HTMLElement>('[data-this-browser-row="item-2"]')!;
    expect(within(away).queryByRole('link')).toBeNull();
    expect(away.querySelector('[aria-disabled="true"]')).toBeTruthy();
    expect(away.textContent).toContain('Offline on another browser');
    // Its one control is Open, disabled, saying why.
    const open = within(away).getByRole('button', { name: 'Open Local 2' });
    expect(open.getAttribute('aria-disabled')).toBe('true');
    expect(open.getAttribute('aria-description')).toBe('Offline on another browser');
    expect(within(away).getAllByRole('button')).toHaveLength(1);
    expect(screen.queryByRole('button', { name: 'New Folder' })).toBeNull();
  });

  it('stays while its view is open and empty, saying so with the way back', async () => {
    const { onNavigate } = page({ kind: 'offline' });
    expect(await screen.findByRole('heading', { name: 'Nothing kept Offline' })).toBeTruthy();
    expect(browserRow()).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Go to My Work' }));
    expect(onNavigate).toHaveBeenCalledWith({ kind: 'all' }, expect.anything());
  });

  it('stays folded on its own view until opened, standing for the folder open inside it (Work Tracker 1420)', async () => {
    writeThisBrowserStore(APP, {
      items: [local(1, { folderId: 'b' })],
      folders: [lf('a', 'Trips'), lf('b', 'Rome', 'a')],
    });
    page({ kind: 'offline', folder: 'b' });
    const offline = await waitFor(() => browserRow()!);
    expect(offline.getAttribute('aria-expanded')).toBe('false');
    expect(offline.getAttribute('aria-selected')).toBe('true');
    expect(spaces().queryByRole('treeitem', { name: 'Rome' })).toBeNull();
    fireEvent.click(within(offline).getByRole('button', { name: 'Expand Offline' }));
    const rome = await waitFor(() => spaces().getByRole('treeitem', { name: 'Rome' }));
    expect(rome.getAttribute('aria-selected')).toBe('true');
    expect(browserRow()!.getAttribute('aria-selected')).toBe('false');
  });

  it('lists its folders nested, opens the current one, and goes to each', async () => {
    // The person opened Offline (a space opens only when the person does it).
    localStorage.setItem(EXPANDED_KEY, JSON.stringify(['this-browser']));
    writeThisBrowserStore(APP, {
      items: [local(1, { folderId: 'b' })],
      folders: [lf('a', 'Trips'), lf('b', 'Rome', 'a')],
    });
    const { onNavigate } = page({ kind: 'offline', folder: 'b' });
    const rome = await waitFor(() => spaces().getByRole('treeitem', { name: 'Rome' }));
    expect(rome.getAttribute('aria-selected')).toBe('true');
    expect(rome.getAttribute('aria-level')).toBe('3');
    fireEvent.click(within(spaces().getByRole('treeitem', { name: 'Trips' })).getByText('Trips'));
    expect(onNavigate).toHaveBeenCalledWith({ kind: 'offline', folder: 'a' }, expect.anything());
  });

  it('keeps Offline’s head and tabs over a folder (Work Tracker 1836)', async () => {
    writeThisBrowserStore(APP, {
      items: [local(1, { folderId: 'b' })],
      folders: [lf('a', 'Trips'), lf('b', 'Rome', 'a')],
    });
    const { onNavigate } = page({ kind: 'offline', folder: 'b' });
    expect(await screen.findByRole('heading', { level: 1, name: 'Rome' })).toBeTruthy();
    const open = await screen.findByRole('button', { name: 'Open Offline' });
    expect((await screen.findByRole('tab', { name: /Files/ })).getAttribute('aria-selected')).toBe(
      'true',
    );
    expect(document.querySelector('[data-folder-path]')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(onNavigate).toHaveBeenLastCalledWith(
      { kind: 'offline', folder: 'a' },
      expect.anything(),
    );
    fireEvent.click(open);
    expect(onNavigate).toHaveBeenLastCalledWith({ kind: 'offline' }, expect.anything());
  });

  it('makes a folder from its menu, named in the row', async () => {
    writeThisBrowserStore(APP, { items: [local(1)], folders: [] });
    page({ kind: 'all' });
    const row = await waitFor(() => browserRow()!);
    fireEvent.click(within(row).getByRole('button', { name: 'Menu for Offline' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'New Folder' }));
    const field = await screen.findByRole('textbox', { name: 'Rename New Folder' });
    fireEvent.change(field, { target: { value: 'Ideas' } });
    fireEvent.keyDown(field, { key: 'Enter' });
    await waitFor(() =>
      expect(readThisBrowserStore(APP).folders.map((f) => f.name)).toEqual(['Ideas']),
    );
    expect(await waitFor(() => spaces().getByRole('treeitem', { name: 'Ideas' }))).toBeTruthy();
  });

  it('takes an item dropped on a folder row quietly, said to screen readers and undone with Cmd/Ctrl+Z', async () => {
    localStorage.setItem(EXPANDED_KEY, JSON.stringify(['this-browser']));
    writeThisBrowserStore(APP, { items: [local(1)], folders: [lf('a', 'Trips')] });
    page({ kind: 'offline' });
    const source = (await screen.findByText('Local 1')).closest('li')!;
    const target = await waitFor(() =>
      spaces().getByRole('treeitem', { name: 'Trips' }).querySelector('[data-tree-row]')!,
    );
    dragOnto(source, target);
    await waitFor(() => expect(readThisBrowserStore(APP).items[0]?.folderId).toBe('a'));
    // No toast (Work Tracker 2030): the live region says it.
    const said = document.querySelector('[data-drop-said]')!;
    await waitFor(() => expect(said.textContent).toBe('Moved “\u2068Local 1\u2069” to Trips.'));
    expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
    fireEvent.keyDown(document.body, { key: 'z', ctrlKey: true });
    await waitFor(() => expect(readThisBrowserStore(APP).items[0]?.folderId ?? null).toBeNull());
    await waitFor(() =>
      expect(said.textContent).toBe('Moved “\u2068Local 1\u2069” back to Offline.'),
    );
    // Once: a second press undoes nothing more.
    fireEvent.keyDown(document.body, { key: 'z', ctrlKey: true });
    expect(readThisBrowserStore(APP).items[0]?.folderId ?? null).toBeNull();
  });
});

describe('the view', () => {
  // Work Tracker 1829: Offline's folder cards are the same prism folder as My Work's.
  it('draws its folders as prism folders, lit by the app while they hold items, its menu marking the selected one', async () => {
    writeThisBrowserStore(APP, {
      items: [1, 2, 3, 4].map((n) => local(n, { folderId: 'a' })),
      folders: [lf('a', 'Trips'), lf('e', 'Empty one'), lf('c', 'Child', 'e')],
    });
    page({ kind: 'offline' });
    const card = await found('[data-local-folder-card="a"]');
    expect(card.hasAttribute('data-prism')).toBe(true);
    expect(card.hasAttribute('data-tinted')).toBe(true);
    expect(card.style.getPropertyValue('--prism-back')).toContain('color-mix');
    // The newest three items stand as papers.
    expect(card.querySelectorAll('[data-prism-paper="item"]')).toHaveLength(3);
    expect(card.querySelector('[data-folder-count]')!.textContent).toMatch(/^4 /);
    // A folder holding only a folder: plain, counting the folder alone.
    const holder = document.querySelector<HTMLElement>('[data-local-folder-card="e"]')!;
    expect(holder.hasAttribute('data-tinted')).toBe(false);
    expect(holder.querySelector('[data-prism-paper]')).toBeNull();
    expect(holder.querySelector('[data-folder-count]')!.textContent).toBe('1 folder');
    fireEvent.click(within(card).getByRole('button', { name: 'Menu for Trips' }));
    await screen.findByRole('menu');
    expect(card.getAttribute('data-selected')).toBe('true');
  });

  it('shows the folders here as cards, then the items here, and opens a folder under its back bar', async () => {
    writeThisBrowserStore(APP, {
      items: [local(1), local(2, { folderId: 'a' }), local(3, { folderId: 'b' })],
      folders: [lf('a', 'Trips'), lf('b', 'Rome', 'a')],
    });
    const { onNavigate, rerender } = page({ kind: 'offline' });
    const card = await found('[data-local-folder-card="a"]');
    expect(within(card).getByText('Trips')).toBeTruthy();
    expect(screen.getByText('Local 1')).toBeTruthy();
    expect(screen.queryByText('Local 2')).toBeNull();
    fireEvent.click(within(card).getByRole('button', { name: 'Open Trips' }));
    expect(onNavigate).toHaveBeenCalledWith({ kind: 'offline', folder: 'a' }, expect.anything());
    rerender({ kind: 'offline', folder: 'b' });
    expect(await screen.findByRole('heading', { level: 1, name: 'Rome' })).toBeTruthy();
    expect(screen.getByText('Local 3')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(onNavigate).toHaveBeenCalledWith({ kind: 'offline', folder: 'a' }, expect.anything());
  });

  it('shows the root for a folder that is not there', async () => {
    writeThisBrowserStore(APP, { items: [local(1)], folders: [] });
    page({ kind: 'offline', folder: 'gone' });
    expect(await screen.findByRole('heading', { level: 1, name: 'Offline' })).toBeTruthy();
    expect(screen.getByText('Local 1')).toBeTruthy();
  });

  it('narrows the folders by name and the items by the lens', async () => {
    writeThisBrowserStore(APP, {
      items: [local(1), local(2)],
      folders: [lf('a', 'Trips'), lf('b', 'Work')],
    });
    page({ kind: 'offline', q: 'trip' });
    await waitFor(() =>
      expect(document.querySelector('[data-local-folder-card="a"]')).toBeTruthy(),
    );
    expect(document.querySelector('[data-local-folder-card="b"]')).toBeNull();
    expect(screen.queryByText('Local 1')).toBeNull();
  });

  it('makes a folder from New Subfolder, named on its card', async () => {
    writeThisBrowserStore(APP, {
      items: [local(1, { folderId: 'a' })],
      folders: [lf('a', 'Trips')],
    });
    page({ kind: 'offline', folder: 'a' });
    fireEvent.click(await screen.findByRole('button', { name: 'New Subfolder' }));
    const field = await screen.findByRole('textbox', { name: 'Rename New Folder' });
    fireEvent.change(field, { target: { value: 'Day One' } });
    fireEvent.keyDown(field, { key: 'Enter' });
    await waitFor(() =>
      expect(readThisBrowserStore(APP).folders.find((f) => f.name === 'Day One')?.parentId).toBe(
        'a',
      ),
    );
  });

  it('draws an empty folder as the shared empty state, and its quiet Delete Folder asks, moves up and leaves for the parent', async () => {
    writeThisBrowserStore(APP, {
      items: [local(1)],
      folders: [lf('a', 'Trips'), lf('b', 'Rome', 'a')],
    });
    const { onNavigate } = page({ kind: 'offline', folder: 'b' });
    expect(await screen.findByRole('heading', { name: 'This folder is empty' })).toBeTruthy();
    const empty = await found('[data-local-folder-empty] [data-empty-state="page"]');
    expect(
      within(empty).getByText('Add a subfolder, or move a file here with Move to Folder.'),
    ).toBeTruthy();
    fireEvent.click(within(empty).getByRole('button', { name: 'Delete Folder' }));
    const ask = await screen.findByRole('dialog', { name: 'Delete “Rome”?' });
    expect(
      within(ask).getByText('Its folders and items move up to Trips. Nothing in it is deleted.'),
    ).toBeTruthy();
    fireEvent.click(within(ask).getByRole('button', { name: 'Delete Folder' }));
    await waitFor(() => expect(readThisBrowserStore(APP).folders.map((f) => f.id)).toEqual(['a']));
    expect(onNavigate).toHaveBeenCalledWith({ kind: 'offline', folder: 'a' }, expect.anything());
  });

  it('offers New Subfolder as an empty folder’s one button where the host can’t make its kind Offline', async () => {
    writeThisBrowserStore(APP, { items: [local(1)], folders: [lf('a', 'Trips')] });
    page({ kind: 'offline', folder: 'a' });
    const empty = await found('[data-local-folder-empty] [data-empty-state="page"]');
    expect(within(empty).queryByRole('button', { name: /^New$/ })).toBeNull();
    fireEvent.click(within(empty).getByRole('button', { name: 'New Subfolder' }));
    const field = await screen.findByRole('textbox', { name: 'Rename New Folder' });
    fireEvent.change(field, { target: { value: 'Day One' } });
    fireEvent.keyDown(field, { key: 'Enter' });
    await waitFor(() =>
      expect(readThisBrowserStore(APP).folders.find((f) => f.name === 'Day One')?.parentId).toBe(
        'a',
      ),
    );
  });

  it('makes the app’s kind Offline in an empty folder from its New, with New Subfolder beside it', async () => {
    writeThisBrowserStore(APP, { items: [local(1)], folders: [lf('a', 'Trips')] });
    const create = vi.fn();
    page({ kind: 'offline', folder: 'a' }, { bits: { create } });
    const empty = await found('[data-local-folder-empty] [data-empty-state="page"]');
    expect(
      within(empty).getByText('Add a file or a subfolder to organise your work.'),
    ).toBeTruthy();
    fireEvent.click(within(empty).getByRole('button', { name: 'New' }));
    const plan = await screen.findByRole('menuitem', { name: 'New Plan' });
    expect(plan.getAttribute('aria-describedby')).toBeTruthy();
    expect(screen.getByText('Kept Offline, in this browser')).toBeTruthy();
    expect(screen.getByRole('menuitem', { name: 'New Subfolder' })).toBeTruthy();
    fireEvent.click(plan);
    expect(create).toHaveBeenCalledWith('a', undefined);
  });

  it('offers New in Offline’s header too, where the host can make its kind there', async () => {
    writeThisBrowserStore(APP, { items: [local(1)], folders: [lf('a', 'Trips')] });
    const create = vi.fn();
    page({ kind: 'offline' }, { bits: { create } });
    await found('[data-local-folder-card="a"]');
    fireEvent.click(screen.getByRole('button', { name: 'Create' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'New Plan' }));
    expect(create).toHaveBeenCalledWith(null, undefined);
  });

  it('draws an empty Offline as the shared empty state, with New at its root', async () => {
    const create = vi.fn();
    page({ kind: 'offline' }, { bits: { create } });
    expect(await screen.findByRole('heading', { name: 'Nothing kept Offline' })).toBeTruthy();
    const empty = await found('[data-this-browser-empty] [data-empty-state="page"]');
    fireEvent.click(within(empty).getByRole('button', { name: 'New' }));
    expect(await screen.findByRole('menuitem', { name: 'New Folder' })).toBeTruthy();
    fireEvent.click(screen.getByRole('menuitem', { name: 'New Plan' }));
    expect(create).toHaveBeenCalledWith(null, undefined);
  });

  it('renames and moves a folder from its card menu, never below itself', async () => {
    writeThisBrowserStore(APP, {
      items: [local(1)],
      folders: [lf('a', 'Trips'), lf('b', 'Work'), lf('c', 'Rome', 'a')],
    });
    page({ kind: 'offline' });
    const card = await found('[data-local-folder-card="a"]');
    fireEvent.click(within(card).getByRole('button', { name: 'Menu for Trips' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Rename' }));
    const field = await screen.findByRole('textbox', { name: 'Rename Trips' });
    fireEvent.change(field, { target: { value: 'Travel' } });
    fireEvent.keyDown(field, { key: 'Enter' });
    await waitFor(() =>
      expect(readThisBrowserStore(APP).folders.find((f) => f.id === 'a')?.name).toBe('Travel'),
    );
    const again = document.querySelector('[data-local-folder-card="a"]') as HTMLElement;
    fireEvent.click(within(again).getByRole('button', { name: 'Menu for Travel' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Move Folder' }));
    const move = await screen.findByRole('dialog', { name: 'Move to folder' });
    // Its own subfolder is no destination.
    expect(within(move).queryByText('Rome')).toBeNull();
    fireEvent.click(within(move).getByRole('button', { name: /Work/ }));
    fireEvent.click(within(move).getByRole('button', { name: 'Move Here' }));
    await waitFor(() =>
      expect(readThisBrowserStore(APP).folders.find((f) => f.id === 'a')?.parentId).toBe('b'),
    );
  });

  it('moves an item into a folder from Move to Folder', async () => {
    writeThisBrowserStore(APP, { items: [local(1)], folders: [lf('a', 'Trips')] });
    page({ kind: 'offline' });
    fireEvent.click(await screen.findByRole('button', { name: 'Move to Folder: Local 1' }));
    const move = await screen.findByRole('dialog', { name: 'Move to folder' });
    expect(within(move).getByText('Pick an Offline folder.')).toBeTruthy();
    fireEvent.click(within(move).getByRole('button', { name: /Trips/ }));
    fireEvent.click(within(move).getByRole('button', { name: 'Move Here' }));
    await waitFor(() => expect(readThisBrowserStore(APP).items[0]?.folderId).toBe('a'));
    expect(await screen.findByText('Moved “⁨Local 1⁩” to Trips.')).toBeTruthy();
  });

  it('says so, and moves nothing, when this browser’s storage is full', async () => {
    writeThisBrowserStore(APP, {
      items: [local(1)],
      folders: [lf('a', 'Trips'), lf('b', 'Rome', 'a')],
    });
    const { onNavigate } = page({ kind: 'offline' });
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });
    const refused = 'Couldn’t save that change. This browser’s storage is full or blocked.';
    try {
      const source = (await screen.findByText('Local 1')).closest('li')!;
      dragOnto(source, await found('[data-local-folder-card="a"]'));
      expect(await screen.findByText(refused)).toBeTruthy();
      expect(screen.queryByText(/^Moved/)).toBeNull();
      expect(readThisBrowserStore(APP).items[0]?.folderId).toBeUndefined();
      fireEvent.click(screen.getByRole('button', { name: 'Move to Archived: Local 1' }));
      await waitFor(() => expect(screen.queryByText(/^Moved/)).toBeNull());
      expect(screen.getByText('Local 1')).toBeTruthy();
      expect(onNavigate).not.toHaveBeenCalled();
    } finally {
      setItem.mockRestore();
    }
  });

  it('drops an item on a folder card', async () => {
    writeThisBrowserStore(APP, { items: [local(1)], folders: [lf('a', 'Trips')] });
    page({ kind: 'offline' });
    const source = (await screen.findByText('Local 1')).closest('li')!;
    const card = await found('[data-local-folder-card="a"]');
    dragOnto(source, card);
    await waitFor(() => expect(readThisBrowserStore(APP).items[0]?.folderId).toBe('a'));
  });
});

describe('Sync keeps its place', () => {
  it('finds the account folder of the same name, the shallowest first', () => {
    const tree = [acct('deep', 'Trips', 'p'), acct('p', 'Parent'), acct('top', 'trips ')];
    expect(sameNameFolder(tree, 'TRIPS')?.id).toBe('top');
    expect(sameNameFolder(tree, 'None')).toBeNull();
    expect(sameNameFolder(tree, '  ')).toBeNull();
    expect(sameNameFolder([{ ...acct('t', 'Trips'), teamId: 'team-1' }], 'Trips')).toBeNull();
  });

  it('in place: syncs an item in a local folder and moves it into the same-named folder', async () => {
    writeThisBrowserStore(APP, {
      items: [local(1, { folderId: 'a' })],
      folders: [lf('a', 'Trips')],
    });
    const index = createFakeIndex({ folders: [acct('acct-trips', 'Trips')] });
    const sync = vi.fn(async () => {
      index.items.push(makeItem(9, { id: 'item-1', title: 'Local 1' }));
    });
    page({ kind: 'offline', folder: 'a' }, { index, bits: { sync } });
    fireEvent.click(await screen.findByRole('button', { name: 'Sync Plan: Local 1' }));
    const ask = await screen.findByRole('dialog', { name: /Sync/ });
    expect(within(ask).getByText(/To go into Trips/)).toBeTruthy();
    fireEvent.click(within(ask).getByRole('button', { name: 'Sync and Move' }));
    await waitFor(() => expect(sync).toHaveBeenCalled());
    await waitFor(() =>
      expect(index.items.find((i) => i.id === 'item-1')?.folderId).toBe('acct-trips'),
    );
  });

  describe('pressed before the account’s folders are in', () => {
    type Listed = Awaited<ReturnType<FakeIndex['client']['listFolders']>>;
    /** The Explorer with the folders' answer in the test's hands, and Sync pressed on the item in Trips. */
    async function pressedEarly(sync = vi.fn(async () => {}), bits: HostBits = { sync }) {
      writeThisBrowserStore(APP, {
        items: [local(1, { folderId: 'a' })],
        folders: [lf('a', 'Trips')],
      });
      const index = createFakeIndex({ folders: [acct('acct-trips', 'Trips')] });
      const answers: { resolve: (l: Listed) => void; reject: (e: Error) => void }[] = [];
      index.client.listFolders = () =>
        new Promise<Listed>((resolve, reject) => void answers.push({ resolve, reject }));
      page({ kind: 'offline', folder: 'a' }, { index, bits });
      fireEvent.click(await screen.findByRole('button', { name: 'Sync Plan: Local 1' }));
      const ask = await screen.findByRole('dialog', { name: /Sync/ });
      return {
        index,
        ask: within(ask),
        answer: (folders: Folder[]) =>
          act(async () => answers.forEach((a) => a.resolve({ folders, nextCursor: null }))),
        fail: () => act(async () => answers.forEach((a) => a.reject(new Error('offline')))),
      };
    }

    it('waits for them, then offers the folder of the same name', async () => {
      const index: { now?: FakeIndex } = {};
      const sync = vi.fn(async () => {
        index.now!.items.push(makeItem(9, { id: 'item-1', title: 'Local 1' }));
      });
      const early = await pressedEarly(sync);
      index.now = early.index;
      expect(early.ask.getByText(/Finding Trips in your account/)).toBeTruthy();
      const go = early.ask.getByRole('button', { name: 'Sync and Move' });
      expect(go.getAttribute('aria-disabled') ?? go.hasAttribute('disabled')).toBeTruthy();
      fireEvent.click(go);
      expect(sync).not.toHaveBeenCalled();
      await early.answer([acct('acct-trips', 'Trips')]);
      expect(await early.ask.findByText(/To go into Trips/)).toBeTruthy();
      fireEvent.click(early.ask.getByRole('button', { name: 'Sync and Move' }));
      await waitFor(() =>
        expect(early.index.items.find((i) => i.id === 'item-1')?.folderId).toBe('acct-trips'),
      );
    });

    it('offers the top of My Work when no folder has that name', async () => {
      const { ask, answer } = await pressedEarly();
      await answer([acct('other', 'Other')]);
      expect(await ask.findByText(/To go into My Work/)).toBeTruthy();
      expect(ask.queryByRole('button', { name: 'Choose Folder' })).toBeNull();
    });

    it('says where it goes when they can’t be loaded, and lets the person pick or cancel', async () => {
      const { ask, fail } = await pressedEarly();
      await fail();
      expect(await ask.findByText(/Your folders couldn’t be loaded/)).toBeTruthy();
      expect(ask.getByText(/To go into My Work/)).toBeTruthy();
      fireEvent.click(ask.getByRole('button', { name: 'Choose Folder' }));
      const move = await screen.findByRole('dialog', { name: 'Move to folder' });
      expect(
        within(move).getByText('Pick a folder here, or a place in your account to sync it to.'),
      ).toBeTruthy();
      fireEvent.click(within(move).getByRole('button', { name: 'Cancel' }));
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    });

    it('waits only so long, and never changes the place it then offered', async () => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
      try {
        const sync = vi.fn(async () => {});
        const { ask, answer } = await pressedEarly(sync);
        await act(async () => void (await vi.advanceTimersByTimeAsync(FOLDERS_WAIT_MS)));
        expect(ask.getByText(/Your folders couldn’t be loaded/)).toBeTruthy();
        await answer([acct('acct-trips', 'Trips')]);
        expect(ask.getByText(/To go into My Work/)).toBeTruthy();
        fireEvent.click(ask.getByRole('button', { name: 'Sync and Move' }));
        expect(sync).toHaveBeenCalledTimes(1);
      } finally {
        vi.useRealTimers();
      }
    });

    it('on the page, where the editor syncs it, says the same', async () => {
      const { ask, fail } = await pressedEarly(undefined, {
        syncHref: (item) => `/project/${item.id}?convert=sync`,
      });
      await fail();
      expect(await ask.findByText(/Your folders couldn’t be loaded/)).toBeTruthy();
      expect(ask.getByText(/opens in the editor to sync, and goes into My Work/)).toBeTruthy();
      expect(ask.getByRole('button', { name: 'Choose Folder' })).toBeTruthy();
    });

    it('can be cancelled while it waits', async () => {
      const { ask } = await pressedEarly();
      fireEvent.click(ask.getByRole('button', { name: 'Cancel' }));
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    });
  });

  it('in place: one at the root syncs at once, as before', async () => {
    writeThisBrowserStore(APP, { items: [local(1)], folders: [] });
    const sync = vi.fn(async () => {});
    page({ kind: 'offline' }, { bits: { sync } });
    fireEvent.click(await screen.findByRole('button', { name: 'Sync Plan: Local 1' }));
    await waitFor(() => expect(sync).toHaveBeenCalled());
    expect(screen.queryByRole('dialog', { name: /Sync/ })).toBeNull();
  });

  it('on the page: notes the place before handing over, and keeps a folder whose last item leaves', async () => {
    writeThisBrowserStore(APP, {
      items: [local(1, { folderId: 'a' })],
      folders: [lf('a', 'Trips')],
    });
    const index = createFakeIndex({ folders: [acct('acct-trips', 'Trips')] });
    const assign = vi.fn();
    const was = window.location;
    Object.defineProperty(window, 'location', {
      value: { ...was, assign, search: '' },
      configurable: true,
    });
    try {
      page(
        { kind: 'offline', folder: 'a' },
        { index, bits: { syncHref: (item) => `/project/${item.id}?convert=sync` } },
      );
      fireEvent.click(await screen.findByRole('button', { name: 'Sync Plan: Local 1' }));
      const ask = await screen.findByRole('dialog', { name: /Sync/ });
      expect(within(ask).getByText(/the next time you’re here/)).toBeTruthy();
      fireEvent.click(within(ask).getByRole('button', { name: 'Sync Plan' }));
      expect(assign).toHaveBeenCalledWith('/project/item-1?convert=sync');
      expect(readSyncPlaces(APP)).toEqual([
        expect.objectContaining({ id: 'item-1', folderId: 'acct-trips', teamId: null }),
      ]);
    } finally {
      Object.defineProperty(window, 'location', { value: was, configurable: true });
    }
  });

  it('on the next load: moves a synced item to its noted place, once', async () => {
    noteSyncPlace(APP, 'item-1', { teamId: null, folderId: 'acct-trips' });
    // A note for a folder that is gone is dropped; one whose item is still here waits.
    noteSyncPlace(APP, 'item-2', { teamId: null, folderId: 'acct-gone' });
    noteSyncPlace(APP, 'item-3', { teamId: null, folderId: 'acct-trips' });
    writeThisBrowserStore(APP, { items: [local(3)], folders: [lf('a', 'Trips')] });
    const index = createFakeIndex({
      folders: [acct('acct-trips', 'Trips')],
      items: [makeItem(1, { id: 'item-1', title: 'Local 1' })],
    });
    page({ kind: 'all' }, { index });
    await waitFor(() =>
      expect(index.items.find((i) => i.id === 'item-1')?.folderId).toBe('acct-trips'),
    );
    expect(readSyncPlaces(APP).map((p) => p.id)).toEqual(['item-3']);
    // The emptied folder stays.
    expect(readThisBrowserStore(APP).folders.map((f) => f.id)).toEqual(['a']);
  });
});

describe('the phone', () => {
  it('names a local folder on the sections bar, and lists the Space in the drawer', async () => {
    writeThisBrowserStore(APP, { items: [local(1)], folders: [lf('a', 'Trips')] });
    page({ kind: 'offline', folder: 'a' });
    const bar = await screen.findByRole('button', { name: 'Open Menu, Current: Trips' });
    fireEvent.click(bar);
    const drawer = await screen.findByRole('dialog', { name: 'Menu' });
    expect(within(drawer).getAllByRole('treeitem', { name: /^Offline/ }).length).toBeGreaterThan(0);
  });

  it('makes local folders through the store helper the menus use', () => {
    expect(createThisBrowserFolder(APP, 'A', null)?.name).toBe('A');
  });
});
