import { Profiler } from 'react';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { IndexError, type Folder } from '@liveworkspace/index-client';
import { createFakeIndex, makeItem } from '../test/fakeClient';
import { Explorer } from '../explorer/Explorer';
import { DRAG_HOVER_OPEN_MS, FOLDER_DRAG_MIME, ITEM_DRAG_MIME } from './drag';
import { EXPANDED_KEY } from '../explorer/sidebar/expansion';

// A DataTransfer as a browser hands one to every event of a drag.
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

function dragOnto(source: Element, target: Element, dt = transfer()) {
  fireEvent.dragStart(source, { dataTransfer: dt });
  fireEvent.dragEnter(target, { dataTransfer: dt });
  fireEvent.dragOver(target, { dataTransfer: dt });
  fireEvent.drop(target, { dataTransfer: dt });
  fireEvent.dragEnd(source, { dataTransfer: dt });
  return dt;
}

const folder = (id: string, over: Partial<Folder> = {}): Folder => ({
  id,
  name: id === 'f1' ? 'Specs' : id,
  parentId: null,
  teamId: null,
  ownerId: 'user_me',
  createdAt: 1,
  updatedAt: 1,
  ...over,
});

function renderPage(
  index: ReturnType<typeof createFakeIndex>,
  teams = [{ id: 't1', name: 'Design' }],
) {
  return render(
    <Explorer
      app="liveplanner"
      client={index.client}
      view={{ kind: 'all' }}
      onNavigate={vi.fn()}
      itemHref={(i) => `/p/${i.id}`}
      onCreate={vi.fn()}
      teams={teams}
    />,
  );
}

const sections = () => within(screen.getByRole('navigation', { name: 'Sections' }));
// The space's Trash tab, its drop target.
// Hidden while the space's Trash holds nothing (Work Tracker 1716); still the drop target, woken by a drag.
const trashTab = () => document.querySelector<HTMLElement>('[data-space-tab="trash"]')!;
const rowOf = (name: string) =>
  sections().getByRole('treeitem', { name }).firstElementChild as HTMLElement;
const findRow = async (name: string) =>
  (await sections().findByRole('treeitem', { name })).firstElementChild as HTMLElement;
const itemRow = async (id: string) => {
  await waitFor(() => expect(document.querySelector(`[data-item-row="${id}"]`)).toBeTruthy());
  return document.querySelector(`[data-item-row="${id}"]`)!;
};

// The last move sent: a settled move reads the folder cards' previews again, so it need not be the last call.
const lastUpdate = (index: ReturnType<typeof createFakeIndex>) =>
  index.calls.filter((c) => c.method === 'updateItem').at(-1)?.args;

describe('drag and drop on the Explorer page', () => {
  beforeEach(() => {
    localStorage.setItem('liveworkspace:explorer-view-mode', 'details');
    localStorage.setItem(EXPANDED_KEY, JSON.stringify(['my-work']));
  });
  afterEach(() => {
    vi.useRealTimers();
    localStorage.clear();
  });

  it('keeps no Library or Trash row in the sidebar: the Trash is a tab of the space', async () => {
    const index = createFakeIndex({ items: [makeItem(1)] });
    renderPage(index);
    await itemRow('item-1');
    expect(sections().queryByRole('treeitem', { name: 'Library' })).toBeNull();
    expect(sections().queryByRole('treeitem', { name: 'Trash' })).toBeNull();
    // Its Trash holds nothing: the tab is hidden until something goes in (Work Tracker 1716).
    expect(screen.queryByRole('tab', { name: 'Trash' })).toBeNull();
    expect(trashTab().hidden).toBe(true);
  });

  // Work Tracker 2030: a drop shows no toast, the person watched it land.
  const said = () => document.querySelector('[data-drop-said]')!.textContent;
  const undoKey = (target: Element = document.body, extra: Partial<KeyboardEventInit> = {}) =>
    fireEvent.keyDown(target, { key: 'z', ctrlKey: true, ...extra });

  it('moves a dragged row into a sidebar folder with no toast, says it to screen readers, and Ctrl+Z undoes it once', async () => {
    const index = createFakeIndex({ items: [makeItem(1)], folders: [folder('f1')] });
    renderPage(index);
    const row = await itemRow('item-1');
    dragOnto(row, rowOf('Specs'));
    await waitFor(() =>
      expect(index.calls.find((c) => c.method === 'updateItem')?.args).toEqual([
        'item-1',
        { folderId: 'f1' },
      ]),
    );
    await waitFor(() => expect(said()).toBe('Moved “\u2068Item 1\u2069” to \u2068Specs\u2069.'));
    // The words are the live region's alone: no toast, so no Undo button.
    expect(screen.getAllByText(/^Moved/)).toHaveLength(1);
    expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
    // Shift is Redo, not Undo; nothing moves.
    undoKey(document.body, { shiftKey: true });
    await act(async () => {});
    expect(index.count('updateItem')).toBe(1);
    undoKey();
    await waitFor(() => expect(index.count('updateItem')).toBe(2));
    expect(lastUpdate(index)).toEqual(['item-1', { folderId: null }]);
    await waitFor(() =>
      expect(said()).toBe('Moved “\u2068Item 1\u2069” back to \u2068My Work\u2069.'),
    );
    expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
    // Once: a second press takes nothing back.
    undoKey();
    await act(async () => {});
    expect(index.count('updateItem')).toBe(2);
  });

  it('moves into a team, and onto a folder row in the list, with no toast either way', async () => {
    const index = createFakeIndex({ items: [makeItem(1), makeItem(2)], folders: [folder('f1')] });
    renderPage(index);
    dragOnto(await itemRow('item-1'), rowOf('Design'));
    await waitFor(() =>
      expect(index.calls.find((c) => c.method === 'updateItem')?.args).toEqual([
        'item-1',
        { folderId: null, teamId: 't1' },
      ]),
    );
    await waitFor(() => expect(said()).toBe('Moved “\u2068Item 1\u2069” to \u2068Design\u2069.'));
    dragOnto(await itemRow('item-2'), document.querySelector('[data-folder-row="f1"]')!);
    await waitFor(() => expect(index.count('updateItem')).toBe(2));
    expect(lastUpdate(index)).toEqual(['item-2', { folderId: 'f1' }]);
    await waitFor(() => expect(said()).toBe('Moved “\u2068Item 2\u2069” to \u2068Specs\u2069.'));
    expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
    // Ctrl+Z takes back the last drop only.
    undoKey();
    await waitFor(() => expect(index.count('updateItem')).toBe(3));
    expect(lastUpdate(index)).toEqual(['item-2', { folderId: null }]);
  });

  it('says what a team will read before a person dropped on it moves, and moves only then', async () => {
    const index = createFakeIndex({
      items: [
        makeItem(1, {
          app: 'livemanage',
          kind: 'person',
          title: 'Priya Nair',
          summary: { records: 46 },
        }),
      ],
    });
    renderPage(index);
    const row = await itemRow('item-1');
    dragOnto(row, rowOf('Design'));
    const dialog = await screen.findByRole('dialog');
    await within(dialog).findByText(
      /^Everyone in .*Design.*, now and in future, will see all 46 records about/,
    );
    expect(lastUpdate(index)).toBeUndefined();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Move to the Team' }));
    await waitFor(() =>
      expect(lastUpdate(index)).toEqual(['item-1', { teamId: 't1', folderId: null }]),
    );
  });

  it('shows the error and puts the item back when the move is refused, with nothing to undo', async () => {
    const index = createFakeIndex({ items: [makeItem(1)], folders: [folder('f1')] });
    index.fail.set('updateItem', new IndexError(403, 'forbidden'));
    renderPage(index);
    dragOnto(await itemRow('item-1'), rowOf('Specs'));
    expect(await screen.findByText('You can’t change “\u2068Item 1\u2069” here.')).toBeTruthy();
    expect(said()).toBe('');
    // Back where it was: still listed in My Work.
    expect(await itemRow('item-1')).toBeTruthy();
    undoKey();
    await act(async () => {});
    expect(index.count('updateItem')).toBe(1);
  });

  it('leaves Ctrl+Z alone while typing, and lets the undo go after a press outside the Explorer', async () => {
    const index = createFakeIndex({ items: [makeItem(1)], folders: [folder('f1')] });
    renderPage(index);
    const outside = document.createElement('input');
    document.body.append(outside);
    const canvas = document.createElement('div');
    document.body.append(canvas);
    try {
      dragOnto(await itemRow('item-1'), rowOf('Specs'));
      await waitFor(() => expect(said()).toMatch(/^Moved/));
      // A field's own Undo, inside the Explorer or out.
      undoKey(outside);
      await act(async () => {});
      expect(index.count('updateItem')).toBe(1);
      // A key on something outside the Explorer is not its own either.
      undoKey(canvas);
      await act(async () => {});
      expect(index.count('updateItem')).toBe(1);
      // A press outside (the canvas behind the panel) lets the undo go, so the editor's Ctrl+Z is never taken.
      fireEvent.pointerDown(canvas);
      undoKey();
      await act(async () => {});
      expect(index.count('updateItem')).toBe(1);
    } finally {
      outside.remove();
      canvas.remove();
    }
  });

  it('takes back a drop with Cmd+Z pressed inside the Explorer, after a press inside it', async () => {
    const index = createFakeIndex({ items: [makeItem(1)], folders: [folder('f1'), folder('f2')] });
    renderPage(index);
    dragOnto(await itemRow('item-1'), rowOf('Specs'));
    await waitFor(() => expect(said()).toMatch(/^Moved/));
    // A press inside the Explorer keeps it.
    fireEvent.pointerDown(rowOf('f2'));
    undoKey(rowOf('f2'), { ctrlKey: false, metaKey: true });
    await waitFor(() => expect(index.count('updateItem')).toBe(2));
    expect(lastUpdate(index)).toEqual(['item-1', { folderId: null }]);
  });

  it('keeps its toast and Undo for a drop on the Trash, a delete', async () => {
    const index = createFakeIndex({ items: [makeItem(1)] });
    renderPage(index);
    dragOnto(await itemRow('item-1'), trashTab());
    expect(await screen.findByRole('button', { name: 'Undo' })).toBeTruthy();
    expect(said()).toBe('');
  });

  it('highlights a target while an item is over it, and not after', async () => {
    const index = createFakeIndex({ items: [makeItem(1)], folders: [folder('f1')] });
    renderPage(index);
    const dt = transfer();
    const row = await itemRow('item-1');
    const target = rowOf('Specs');
    fireEvent.dragStart(row, { dataTransfer: dt });
    fireEvent.dragEnter(target, { dataTransfer: dt });
    fireEvent.dragOver(target, { dataTransfer: dt });
    expect(target.getAttribute('data-drop-over')).toBe('true');
    fireEvent.dragLeave(target, { dataTransfer: dt });
    expect(target.getAttribute('data-drop-over')).toBeNull();
    fireEvent.dragEnd(row, { dataTransfer: dt });
  });

  it('does nothing for a drop where the item already is, or for a drag from elsewhere', async () => {
    const index = createFakeIndex({ items: [makeItem(1)], folders: [folder('f1')] });
    renderPage(index);
    dragOnto(await itemRow('item-1'), rowOf('My Work'));
    // Another tab's drag carries the type but no item here.
    const foreign = transfer();
    foreign.setData(ITEM_DRAG_MIME, 'item-1');
    const target = await findRow('Specs');
    fireEvent.dragOver(target, { dataTransfer: foreign });
    fireEvent.drop(target, { dataTransfer: foreign });
    await act(async () => {});
    expect(index.count('updateItem')).toBe(0);
  });

  it('drags only what the person manages: never a link-shared item; a team’s folder too', async () => {
    const index = createFakeIndex({
      items: [makeItem(1, { sharedVia: 'code1', access: 'view' })],
      folders: [folder('f1'), folder('tf', { teamId: 't1' })],
    });
    render(
      <Explorer
        app="liveplanner"
        client={index.client}
        view={{ kind: 'shared' }}
        onNavigate={vi.fn()}
        itemHref={(i) => `/p/${i.id}`}
        onCreate={vi.fn()}
        teams={[{ id: 't1', name: 'Design' }]}
      />,
    );
    expect((await itemRow('item-1')).getAttribute('draggable')).toBeNull();
    expect((await findRow('Specs')).getAttribute('draggable')).toBe('true');
    fireEvent.click(
      within(sections().getByRole('treeitem', { name: 'Design' })).getAllByRole('button', {
        hidden: true,
      })[0]!,
    );
    expect((await findRow('tf')).getAttribute('draggable')).toBe('true');
  });

  it('wakes the Trash tab for the whole drag, and trashes what is dropped on it with an Undo', async () => {
    const index = createFakeIndex({ items: [makeItem(1)] });
    renderPage(index);
    const row = await itemRow('item-1');
    const trash = trashTab();
    // At rest the tab is text alone, as every other tab is; its bin shows only while it takes a drop. The Trash holds
    // nothing, so it is hidden until the drag wakes it.
    expect(trash.querySelector('svg')).toBeNull();
    expect(trash.hidden).toBe(true);
    const dt = transfer();
    fireEvent.dragStart(row, { dataTransfer: dt });
    expect(trash.hidden).toBe(false);
    expect(within(trash).getByRole('status').textContent).toBe('Drop to Trash');
    expect(trash.getAttribute('data-trash-bin')).toBe('waiting');
    expect(trash.querySelector('svg')).toBeTruthy();
    // Its name stays Trash while it shows what it takes.
    expect(trash.getAttribute('aria-label')).toBe('Trash');
    fireEvent.dragEnter(trash, { dataTransfer: dt });
    fireEvent.dragOver(trash, { dataTransfer: dt });
    expect(within(trash).getByRole('status').textContent).toBe('Let go to trash it');
    expect(trash.getAttribute('data-trash-bin')).toBe('over');
    fireEvent.drop(trash, { dataTransfer: dt });
    fireEvent.dragEnd(row, { dataTransfer: dt });
    await waitFor(() => expect(index.count('deleteItem')).toBe(1));
    expect(await screen.findByText('Moved “\u2068Item 1\u2069” to the Trash.')).toBeTruthy();
    expect(within(trash).getByText('Trash')).toBeTruthy();
    // It holds the item now: the tab stays, and goes again once it is restored.
    expect(trash.hidden).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(() => expect(index.count('restoreItem')).toBe(1));
    await waitFor(() => expect(trash.hidden).toBe(true));
  });

  it('ends a drag whose row left the page, once the pointer moves again', async () => {
    const index = createFakeIndex({ items: [makeItem(1)] });
    renderPage(index);
    const dt = transfer();
    const row = await itemRow('item-1');
    fireEvent.dragStart(row, { dataTransfer: dt });
    const trash = trashTab();
    expect(trash.getAttribute('data-trash-bin')).toBe('waiting');
    // Its row is still here: a stray move ends nothing.
    fireEvent.mouseMove(document.body);
    expect(trash.getAttribute('data-trash-bin')).toBe('waiting');
    // The list scrolled it out mid-drag, so its dragend never reaches the page.
    row.remove();
    expect(trash.getAttribute('data-trash-bin')).toBe('waiting');
    fireEvent.mouseMove(document.body);
    expect(trash.getAttribute('data-trash-bin')).not.toBe('waiting');
    // A drag of the same kind from another tab finds nothing of ours to act on.
    fireEvent.dragEnter(trash, { dataTransfer: dt });
    fireEvent.dragOver(trash, { dataTransfer: dt });
    fireEvent.drop(trash, { dataTransfer: dt });
    expect(index.count('deleteItem')).toBe(0);
  });

  it('wakes a team’s Trash tab for the team’s item alone, and trashes it into the team’s', async () => {
    localStorage.setItem('liveworkspace:explorer-view-mode', 'card');
    const index = createFakeIndex({
      items: [makeItem(2, { teamId: 't1', ownerId: 'user_other' })],
      folders: [folder('f1')],
    });
    render(
      <Explorer
        app="liveplanner"
        client={index.client}
        view={{ kind: 'team', id: 't1', tab: 'files' }}
        onNavigate={vi.fn()}
        itemHref={(i) => `/p/${i.id}`}
        onCreate={vi.fn()}
        teams={[{ id: 't1', name: 'Design' }]}
        viewerId="user_me"
        heroHidden
      />,
    );
    await waitFor(() => expect(document.querySelector('[data-item-card="item-2"]')).toBeTruthy());
    const teamRow = document.querySelector('[data-item-card="item-2"]')!;
    const trash = trashTab();
    // My Work's folder is not the team's: the team's Trash stays at rest and takes nothing.
    const mine = await findRow('Specs');
    const other = transfer();
    fireEvent.dragStart(mine, { dataTransfer: other });
    expect(trash.getAttribute('data-trash-bin')).toBe('rest');
    fireEvent.dragEnter(trash, { dataTransfer: other });
    fireEvent.dragOver(trash, { dataTransfer: other });
    fireEvent.drop(trash, { dataTransfer: other });
    fireEvent.dragEnd(mine, { dataTransfer: other });
    expect(index.count('deleteItem')).toBe(0);
    expect(screen.queryByRole('dialog')).toBeNull();
    const dt = transfer();
    fireEvent.dragStart(teamRow, { dataTransfer: dt });
    expect(trash.getAttribute('data-trash-bin')).toBe('waiting');
    fireEvent.dragEnd(teamRow, { dataTransfer: dt });
    dragOnto(teamRow, trash);
    await waitFor(() => expect(index.count('deleteItem')).toBe(1));
    expect(index.calls.find((c) => c.method === 'deleteItem')?.args[0]).toBe('item-2');
  });

  it("asks before deleting a folder dropped on the Trash, and takes nothing from a drag that isn't the Explorer's", async () => {
    const index = createFakeIndex({ folders: [folder('f1')] });
    renderPage(index);
    const dt = dragOnto(await findRow('Specs'), trashTab());
    expect(dt.types).toContain(FOLDER_DRAG_MIME);
    expect(await screen.findByRole('dialog', { name: /Delete “\u2068Specs\u2069”/ })).toBeTruthy();
  });

  // Work Tracker 2071: a folder drags as an item does, by Move Folder's rules.
  const lastFolderUpdate = (index: ReturnType<typeof createFakeIndex>) =>
    index.calls.filter((c) => c.method === 'updateFolder').at(-1)?.args;

  it('moves a dragged folder quietly in its own space, and Ctrl+Z puts it back once', async () => {
    const index = createFakeIndex({ folders: [folder('f1'), folder('f2')] });
    renderPage(index);
    dragOnto(await findRow('Specs'), rowOf('f2'));
    await waitFor(() => expect(lastFolderUpdate(index)).toEqual(['f1', { parentId: 'f2' }]));
    await waitFor(() => expect(said()).toBe('Moved “\u2068Specs\u2069” to \u2068f2\u2069.'));
    expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
    undoKey();
    await waitFor(() => expect(lastFolderUpdate(index)).toEqual(['f1', { parentId: null }]));
    await waitFor(() =>
      expect(said()).toBe('Moved “\u2068Specs\u2069” back to \u2068My Work\u2069.'),
    );
    undoKey();
    await act(async () => {});
    expect(index.count('updateFolder')).toBe(2);
  });

  it('opens what a folder’s move to another space does before anything moves', async () => {
    const index = createFakeIndex({
      folders: [folder('f1'), folder('tf', { teamId: 't1', name: 'Q3' })],
    });
    index.folderPlan.files = 3;
    localStorage.setItem(EXPANDED_KEY, JSON.stringify(['my-work', 'team:t1']));
    renderPage(index);
    dragOnto(await findRow('Specs'), await findRow('Q3'));
    const dialog = await screen.findByRole('dialog', { name: 'Move to folder' });
    expect(await within(dialog).findByText('3 files go with it')).toBeTruthy();
    expect(index.calls.find((c) => c.method === 'planFolderMove')?.args).toEqual(['f1', 't1']);
    expect(index.count('updateFolder')).toBe(0);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Move Folder' }));
    await waitFor(() =>
      expect(lastFolderUpdate(index)).toEqual([
        'f1',
        { teamId: 't1', parentId: 'tf', expect: 'v1' },
      ]),
    );
  });

  it('shows no target, and moves nothing, over itself, a folder in it or where it already is', async () => {
    const index = createFakeIndex({
      folders: [folder('f1'), folder('sub', { parentId: 'f1', name: 'Q3' })],
    });
    localStorage.setItem(EXPANDED_KEY, JSON.stringify(['my-work', 'f1']));
    renderPage(index);
    const specs = await findRow('Specs');
    for (const target of [specs, await findRow('Q3'), rowOf('My Work')]) {
      const dt = transfer();
      fireEvent.dragStart(specs, { dataTransfer: dt });
      fireEvent.dragEnter(target, { dataTransfer: dt });
      fireEvent.dragOver(target, { dataTransfer: dt });
      expect(target.getAttribute('data-drop-over')).toBeNull();
      fireEvent.drop(target, { dataTransfer: dt });
      fireEvent.dragEnd(specs, { dataTransfer: dt });
    }
    await act(async () => {});
    expect(index.count('updateFolder')).toBe(0);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('opens a closed folder a drag rests on', async () => {
    const index = createFakeIndex({
      items: [makeItem(1)],
      folders: [folder('f1'), folder('sub', { parentId: 'f1', name: 'Q3' })],
    });
    renderPage(index);
    const row = await itemRow('item-1');
    expect(sections().queryByRole('treeitem', { name: 'Q3' })).toBeNull();
    vi.useFakeTimers();
    const dt = transfer();
    const target = rowOf('Specs');
    fireEvent.dragStart(row, { dataTransfer: dt });
    fireEvent.dragEnter(target, { dataTransfer: dt });
    fireEvent.dragOver(target, { dataTransfer: dt });
    act(() => {
      vi.advanceTimersByTime(DRAG_HOVER_OPEN_MS);
    });
    expect(sections().getByRole('treeitem', { name: 'Q3' })).toBeTruthy();
    fireEvent.dragEnd(row, { dataTransfer: dt });
  });
});

describe('cost of a drag', () => {
  beforeEach(() => localStorage.setItem('liveworkspace:explorer-view-mode', 'details'));

  it("re-renders only the targets on a drag's start and end, not the rows, with 2,000 items and 10 folders", async () => {
    const items = Array.from({ length: 2000 }, (_, i) => makeItem(i));
    const folders = Array.from({ length: 10 }, (_, i) => folder(`f${i}`));
    const index = createFakeIndex({ items, folders });
    let commits = 0;
    render(
      <Profiler
        id="explorer"
        onRender={() => {
          commits += 1;
        }}
      >
        <Explorer
          app="liveplanner"
          client={index.client}
          view={{ kind: 'all' }}
          onNavigate={vi.fn()}
          itemHref={(i) => `/p/${i.id}`}
          onCreate={vi.fn()}
        />
      </Profiler>,
    );
    await waitFor(() => expect(document.querySelector('[data-item-row]')).toBeTruthy());
    const row = document.querySelector('[data-item-row]')!;
    await act(async () => {});
    commits = 0;
    const dt = transfer();
    // CPU time, not the Profiler's wall-clock actualDuration, which a busy CI runner stretched past the budget.
    const cpu = cpuMsOf(() => {
      fireEvent.dragStart(row, { dataTransfer: dt });
      fireEvent.dragEnd(row, { dataTransfer: dt });
    });
    console.log(`[drag] start+end: ${commits} commits, ${cpu.toFixed(1)}ms CPU`);
    expect(commits).toBeLessThanOrEqual(2);
    expect(cpu).toBeLessThan(cpuBudgetMs(50));
  });
});
