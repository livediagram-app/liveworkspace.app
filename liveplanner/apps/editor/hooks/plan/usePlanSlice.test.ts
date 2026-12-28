// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { ITEM_TYPES } from '@liveplanner/items';
import type { Element, Tab } from '@liveplanner/project';
import { usePlanSlice } from './usePlanSlice';
import { takeFreshTitleKeys } from '@/components/plan/fresh-title-keys';
import { registerPlanBoardTarget, type PlanBoardTarget } from './plan-board-targets';

// docs/specs/026-plan/plan-mode.md "Cost": the Plan context keeps its identity across editor renders
// that change nothing Plan holds, so boards and cards are not re-rendered by every canvas change.
describe('usePlanSlice', () => {
  const planItems = {
    items: new Map(),
    status: 'ready',
    self: null,
    refetch: vi.fn(),
    write: vi.fn(),
  } as never;
  const itemTypes = { types: ITEM_TYPES } as never;
  const presence = new Map();
  const participants: never[] = [];
  const statusNames = new Map<string, string>();

  it('keeps the context while the editor hands over fresh callbacks', () => {
    const { result, rerender } = renderHook(() =>
      usePlanSlice({
        planItems,
        itemTypes,
        canEdit: true,
        canVote: true,
        teamPeople: participants,
        presence,
        statusNames,
        // Fresh every render, as the editor's are.
        commit: () => {},
        select: () => {},
        announce: () => {},
        publishPresence: () => {},
      }),
    );
    const first = result.current.context;
    rerender();
    rerender();
    expect(result.current.context).toBe(first);
  });

  it('calls the latest callback the editor handed over', () => {
    const commits: string[] = [];
    let tag = 'a';
    const { result, rerender } = renderHook(() =>
      usePlanSlice({
        planItems,
        itemTypes,
        canEdit: true,
        canVote: true,
        teamPeople: participants,
        presence,
        statusNames,
        commit: () => commits.push(tag),
        select: () => {},
        announce: () => {},
      }),
    );
    tag = 'b';
    rerender();
    result.current.context.removeCard('x');
    expect(commits).toEqual(['b']);
  });

  it("sets a Plan card's own settings, and leaves every other element alone", () => {
    let applied: Element[] = [];
    const card = { id: 'card', type: 'shape', shape: 'plan-card', planCard: { itemId: 'a' } };
    const other = { id: 'other', type: 'shape', shape: 'square' };
    const { result } = renderHook(() =>
      usePlanSlice({
        planItems,
        itemTypes,
        canEdit: true,
        canVote: true,
        teamPeople: participants,
        presence,
        statusNames,
        commit: (map: (els: Element[]) => Element[]) => {
          applied = map([card, other] as never);
        },
        select: () => {},
        announce: () => {},
      }),
    );
    result.current.context.updateCard('card', { itemId: 'a', size: 'minimal' });
    expect(applied).toEqual([{ ...card, planCard: { itemId: 'a', size: 'minimal' } }, other]);
  });

  // docs/specs/026-plan/items.md "Comments": the card panel's threads read the owner id off the slice.
  it('hands on the owner id the threads mark this person’s own comments by', () => {
    const { result } = renderHook(() =>
      usePlanSlice({
        planItems: { ...(planItems as object), ownerId: 'owner-me' } as never,
        itemTypes,
        canEdit: true,
        canVote: true,
        teamPeople: participants,
        presence,
        statusNames,
        commit: () => {},
        select: () => {},
        announce: () => {},
      }),
    );
    expect(result.current.context.ownerId).toBe('owner-me');
  });

  // docs/specs/026-plan/plan-board.md "Column settings": Delete Status takes the state off every other board.
  it('takes a deleted state’s columns off every other board, in every tab', () => {
    const commitTabs = vi.fn<NonNullable<Parameters<typeof usePlanSlice>[0]['commitTabs']>>();
    const { result } = renderHook(() =>
      usePlanSlice({
        planItems,
        itemTypes,
        canEdit: true,
        canVote: true,
        teamPeople: participants,
        presence,
        statusNames,
        commit: () => {},
        commitTabs,
        select: () => {},
        announce: () => {},
      }),
    );
    const board = (id: string, statuses: string[]) => ({
      id,
      type: 'shape',
      shape: 'plan-board',
      planBoard: { title: id, columns: statuses.map((s) => ({ id: s, status: s, name: s })) },
    });
    // Tabs as stored, partial: the slice reads their Plan boards only.
    const tabs = [
      { id: 't1', elements: [board('here', ['todo', 'done']), board('other', ['todo', 'done'])] },
      { id: 't2', elements: [board('far', ['done'])] },
    ] as unknown as Tab[];
    result.current.context.removeStatusColumns('todo', 'here');
    const next = commitTabs.mock.calls[0]![0](tabs);
    const cols = (t: number, i: number) =>
      (
        next[t]!.elements[i] as { planBoard: { columns: { status: string }[] } }
      ).planBoard.columns.map((c) => c.status);
    expect(cols(0, 0)).toEqual(['todo', 'done']);
    expect(cols(0, 1)).toEqual(['done']);
    expect(next[1]).toBe(tabs[1]);
  });

  // docs/specs/026-plan/card-conditions.md "Renaming a state": by its id, on every board in every tab, one commit.
  it('renames a state’s columns on every board, keeping its id', () => {
    const commitTabs = vi.fn<NonNullable<Parameters<typeof usePlanSlice>[0]['commitTabs']>>();
    const { result } = renderHook(() =>
      usePlanSlice({
        planItems,
        itemTypes,
        canEdit: true,
        canVote: true,
        teamPeople: participants,
        presence,
        statusNames,
        commit: () => {},
        commitTabs,
        select: () => {},
        announce: () => {},
      }),
    );
    const board = (id: string, statuses: string[]) => ({
      id,
      type: 'shape',
      shape: 'plan-board',
      planBoard: { title: id, columns: statuses.map((s) => ({ id: s, status: s, name: s })) },
    });
    const tabs = [
      { id: 't1', elements: [board('here', ['todo', 'done'])] },
      { id: 't2', elements: [board('far', ['done'])] },
      { id: 't3', elements: [board('none', ['todo'])] },
    ] as unknown as Tab[];
    result.current.context.renameStates?.(new Map([['done', 'shipped']]));
    expect(commitTabs).toHaveBeenCalledTimes(1);
    const next = commitTabs.mock.calls[0]![0](tabs);
    const cols = (t: number) =>
      (next[t]!.elements[0] as { planBoard: { columns: { status: string; name: string }[] } })
        .planBoard.columns;
    expect(cols(0)).toEqual([
      { id: 'todo', status: 'todo', name: 'todo' },
      { id: 'done', status: 'done', name: 'Shipped' },
    ]);
    expect(cols(1)).toEqual([{ id: 'done', status: 'done', name: 'Shipped' }]);
    expect(next[2]).toBe(tabs[2]);
    result.current.context.renameStates?.(new Map());
    expect(commitTabs).toHaveBeenCalledTimes(1);
  });

  // docs/specs/026-plan/items.md "Trash": many cards go as one write, one card as its own patch.
  it('sends many cards to the Trash as one write, skipping trashed and missing ones', () => {
    const write = vi.fn(async () => true);
    const card = (id: string, status: string) => [
      id,
      { id, type: 'task', fields: { title: id, status } },
    ];
    const items = new Map([card('a', 'todo'), card('b', 'doing'), card('c', 'trash')] as never);
    const { result } = renderHook(() =>
      usePlanSlice({
        planItems: { ...(planItems as object), items, write } as never,
        itemTypes,
        canEdit: true,
        canVote: true,
        teamPeople: participants,
        presence,
        statusNames,
        commit: () => {},
        select: () => {},
        announce: () => {},
      }),
    );
    let went = 0;
    act(() => {
      went = result.current.context.trashItems(['a', 'b', 'c', 'gone']);
    });
    expect(went).toBe(2);
    expect(write).toHaveBeenLastCalledWith({
      kind: 'patches',
      patches: [
        { id: 'a', patch: { set: { status: 'trash', trashedFrom: 'todo' } } },
        { id: 'b', patch: { set: { status: 'trash', trashedFrom: 'doing' } } },
      ],
    });
    act(() => result.current.context.trashItem('a'));
    expect(write).toHaveBeenLastCalledWith({
      kind: 'patch',
      id: 'a',
      patch: { set: { status: 'trash', trashedFrom: 'todo' } },
    });
    write.mockClear();
    expect(result.current.context.trashItems(['c', 'gone'])).toBe(0);
    expect(write).not.toHaveBeenCalled();
  });

  // docs/specs/026-plan/plan-templates.md "Example cards": many cards change as one write.
  it('changes many cards as one write, one card as its own patch, and none as no write', () => {
    const write = vi.fn(async () => true);
    const { result } = renderHook(() =>
      usePlanSlice({
        planItems: { ...(planItems as object), write } as never,
        itemTypes,
        canEdit: true,
        canVote: true,
        teamPeople: participants,
        presence,
        statusNames,
        commit: () => {},
        select: () => {},
        announce: () => {},
      }),
    );
    const keep = (id: string) => ({ id, patch: { clear: ['example'] } });
    act(() => result.current.context.patchItems?.([keep('a'), keep('b')]));
    expect(write).toHaveBeenLastCalledWith({ kind: 'patches', patches: [keep('a'), keep('b')] });
    act(() => result.current.context.patchItems?.([keep('a')]));
    expect(write).toHaveBeenLastCalledWith({
      kind: 'patch',
      id: 'a',
      patch: { clear: ['example'] },
    });
    write.mockClear();
    act(() => result.current.context.patchItems?.([]));
    expect(write).not.toHaveBeenCalled();
  });

  // docs/specs/026-plan/plan-board.md "Breadcrumb": a card opened from inside the panel steps the trail; one
  // opened any other way starts it afresh.
  it('steps the card trail from inside the panel and restarts it from a board', () => {
    const { result } = renderHook(() =>
      usePlanSlice({
        planItems,
        itemTypes,
        canEdit: true,
        canVote: true,
        teamPeople: participants,
        presence,
        statusNames,
        commit: () => {},
        select: () => {},
        announce: () => {},
      }),
    );
    act(() => result.current.context.openItem('task'));
    act(() => result.current.context.openItem('project', 'Parent'));
    act(() => result.current.context.openItem('sibling', 'ChildCard'));
    expect(result.current.itemTrail).toEqual(['task', 'project', 'sibling']);
    act(() => result.current.context.openItem('task', 'Breadcrumb'));
    expect(result.current.itemTrail).toEqual(['task']);
    act(() => result.current.context.openItem('project', 'Parent'));
    act(() => result.current.context.openItem('elsewhere'));
    expect(result.current.itemTrail).toEqual(['elsewhere']);
    expect(result.current.openItemId).toBe('elsewhere');
  });

  // docs/specs/026-plan/plan-board.md "Open an item": a card this person just made opens with its title
  // selected; any other open (a click, a remote card, a crumb) is not fresh.
  it('opens a card just made as fresh, and any other open as not', () => {
    const { result } = renderHook(() =>
      usePlanSlice({
        planItems,
        itemTypes,
        canEdit: true,
        canVote: true,
        teamPeople: participants,
        presence,
        statusNames,
        commit: () => {},
        select: () => {},
        announce: () => {},
      }),
    );
    act(() => result.current.context.openNewItem('made'));
    expect(result.current.openItemId).toBe('made');
    expect(result.current.freshItemId).toBe('made');
    // Keys typed before its title takes focus are held for it (fresh-title-keys.ts).
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'F', bubbles: true }));
    expect(takeFreshTitleKeys()).toBe('F');
    act(() => result.current.context.openItem('other'));
    expect(result.current.freshItemId).toBeNull();
    act(() => result.current.context.openNewItem('made-2'));
    act(() => result.current.closeItem());
    expect(result.current.openItemId).toBeNull();
    expect(result.current.freshItemId).toBeNull();
  });
});

// docs/specs/026-plan/plan-board.md "Working on a board" and item-types.md "An item type": a canvas Plan card dropped
// on a board is checked before it moves, and leaves the canvas only once the move has landed.
describe('a canvas Plan card dropped on a board', () => {
  const types = ITEM_TYPES.map((t) => (t.id === 'task' ? { ...t, excludedStatuses: ['done'] } : t));
  const cardEl = { id: 'el-1', type: 'shape', shape: 'plan-card', planCard: { itemId: 'i1' } };
  function slice(status: string, ok = true) {
    const write = vi.fn(async () => ok);
    const commit = vi.fn();
    const announce = vi.fn();
    const notify = vi.fn();
    const items = new Map([['i1', { id: 'i1', type: 'task', fields: { title: 'T', status } }]]);
    const { result } = renderHook(() =>
      usePlanSlice({
        planItems: { items, status: 'ready', self: null, refetch: vi.fn(), write } as never,
        itemTypes: { types } as never,
        canEdit: true,
        canVote: true,
        teamPeople: [],
        presence: new Map(),
        statusNames: new Map([['done', 'Done']]),
        commit,
        select: () => {},
        announce,
        notify,
      }),
    );
    return { result, write, commit, announce, notify };
  }

  it('refuses a status the card’s type leaves out: nothing moves, the card goes back, it is said', () => {
    const { result, write, commit, notify } = slice('todo');
    let answer: string | undefined;
    act(() => {
      answer = result.current.dropPlanCardOnBoard(cardEl as unknown as Element, 'done');
    });
    // 'refused': the drag puts the canvas card back where it started.
    expect(answer).toBe('refused');
    expect(write).not.toHaveBeenCalled();
    expect(commit).not.toHaveBeenCalled();
    expect(notify).toHaveBeenCalledWith("Task cards can't be Done");
  });

  it('refuses a board that does not show the card’s type', () => {
    const target = {
      accepts: () => false,
      refusal: () => 'This board shows Bug cards',
    } as unknown as PlanBoardTarget;
    const off = registerPlanBoardTarget('board-1', target);
    const { result, write, commit, notify } = slice('todo');
    let answer: string | undefined;
    act(() => {
      answer = result.current.dropPlanCardOnBoard(cardEl as unknown as Element, 'doing', 'board-1');
    });
    expect(answer).toBe('refused');
    expect(write).not.toHaveBeenCalled();
    expect(commit).not.toHaveBeenCalled();
    expect(notify).toHaveBeenCalledWith('This board shows Bug cards');
    off();
  });

  it('moves the item, then takes the canvas card away', async () => {
    const { result, write, commit } = slice('todo');
    let answer: string | undefined = 'unset';
    await act(async () => {
      answer = result.current.dropPlanCardOnBoard(cardEl as unknown as Element, 'doing');
    });
    expect(answer).toBeUndefined();
    expect(write).toHaveBeenCalledWith({
      kind: 'move',
      id: 'i1',
      move: { status: 'doing', before: null },
    });
    expect(commit).toHaveBeenCalledOnce();
  });

  it('lands by the board’s own rule: an Archive board archives the card, keeping its status', async () => {
    const canvasDrop = vi.fn(() => ({ kind: 'archive' as const }));
    const target = {
      accepts: () => true,
      refusal: () => '',
      refuseAt: () => null,
      canvasDrop,
    } as unknown as PlanBoardTarget;
    const off = registerPlanBoardTarget('board-1', target);
    const { result, write, commit } = slice('doing');
    await act(async () => {
      result.current.dropPlanCardOnBoard(cardEl as unknown as Element, 'archived', 'board-1', 'l1');
    });
    expect(canvasDrop).toHaveBeenCalledWith('i1', {
      status: 'archived',
      laneKey: 'l1',
      beforeId: null,
    });
    expect(write).toHaveBeenCalledWith({
      kind: 'patch',
      id: 'i1',
      patch: { set: { archived: true } },
    });
    expect(commit).toHaveBeenCalledOnce();
    off();
  });

  it('writes the board’s landing, never the All Cards column’s own status', async () => {
    const move = { status: 'doing', before: null, set: { priority: 'high' } };
    const target = {
      accepts: () => true,
      refusal: () => '',
      refuseAt: () => null,
      canvasDrop: () => ({ kind: 'move' as const, move }),
    } as unknown as PlanBoardTarget;
    const off = registerPlanBoardTarget('board-1', target);
    const { result, write } = slice('doing');
    await act(async () => {
      result.current.dropPlanCardOnBoard(cardEl as unknown as Element, 'all', 'board-1', 'l2');
    });
    expect(write).toHaveBeenCalledWith({ kind: 'move', id: 'i1', move });
    off();
  });

  it('refuses what the board refuses for that cell', () => {
    const target = {
      accepts: () => true,
      refusal: () => '',
      refuseAt: () => "Task cards can't be Done",
      canvasDrop: () => ({ kind: 'move' as const, move: { status: 'done', before: null } }),
    } as unknown as PlanBoardTarget;
    const off = registerPlanBoardTarget('board-1', target);
    const { result, write, notify } = slice('todo');
    let answer: string | undefined;
    act(() => {
      answer = result.current.dropPlanCardOnBoard(
        cardEl as unknown as Element,
        'all',
        'board-1',
        'l1',
      );
    });
    expect(answer).toBe('refused');
    expect(write).not.toHaveBeenCalled();
    expect(notify).toHaveBeenCalledWith("Task cards can't be Done");
    off();
  });

  it('keeps the canvas card when the move fails', async () => {
    const { result, write, commit } = slice('todo', false);
    await act(async () =>
      result.current.dropPlanCardOnBoard(cardEl as unknown as Element, 'doing'),
    );
    expect(write).toHaveBeenCalled();
    expect(commit).not.toHaveBeenCalled();
  });
});

// docs/specs/026-plan/items.md "Trash": emptying the Trash cannot be undone, so it records no undo step.
describe('usePlanSlice emptyTrash', () => {
  it('deletes every trashed card quietly, never through the undoable write', async () => {
    const trashed = (id: string) => ({ id, type: 'task', fields: { status: 'trash' } });
    const write = vi.fn(async () => true);
    const writeQuiet = vi.fn(async () => true);
    const { result } = renderHook(() =>
      usePlanSlice({
        planItems: {
          items: new Map([
            ['a', trashed('a')],
            ['b', trashed('b')],
            ['c', { id: 'c', type: 'task', fields: { status: 'todo' } }],
          ]),
          status: 'ready',
          self: null,
          refetch: vi.fn(),
          write,
          writeQuiet,
        } as never,
        itemTypes: { types: ITEM_TYPES } as never,
        canEdit: true,
        canVote: true,
        teamPeople: [],
        presence: new Map(),
        statusNames: new Map(),
        commit: () => {},
        select: () => {},
        announce: () => {},
      }),
    );
    await act(async () => void (await result.current.context.emptyTrash()));
    expect(write).not.toHaveBeenCalled();
    expect(writeQuiet.mock.calls.map((c) => (c as unknown as [{ id: string }])[0].id)).toEqual([
      'a',
      'b',
    ]);
  });

  // docs/specs/026-plan/items.md "Merging cards": an Editor's, never a link confined to one tab; one write, the kept
  // card opened after.
  it('sets up a merge, swaps its sides and sends it as one write', async () => {
    const write = vi.fn(async () => true);
    const slice = (canEdit: boolean, scope?: unknown) =>
      renderHook(() =>
        usePlanSlice({
          planItems: {
            items: new Map(),
            status: 'ready',
            self: null,
            refetch: vi.fn(),
            write,
            scope,
          } as never,
          itemTypes: { types: ITEM_TYPES } as never,
          canEdit,
          canVote: true,
          teamPeople: [],
          presence: new Map(),
          statusNames: new Map(),
          commit: () => {},
          select: () => {},
          announce: () => {},
        }),
      ).result;
    expect(slice(false).current.context.startMerge).toBeUndefined();
    expect(slice(true, { tabId: 't1', ids: new Set() }).current.context.mergeItems).toBeUndefined();
    const result = slice(true);
    act(() => result.current.context.startMerge?.('a'));
    expect(result.current.merging).toEqual({ from: 'a', keep: null });
    act(() => result.current.swapMerge());
    expect(result.current.merging).toEqual({ from: 'a', keep: null });
    act(() => result.current.pickMergeKeep('b'));
    expect(result.current.merging).toEqual({ from: 'a', keep: 'b' });
    act(() => result.current.swapMerge());
    expect(result.current.merging).toEqual({ from: 'b', keep: 'a' });
    act(() => result.current.closeMerge());
    expect(result.current.merging).toBeNull();
    act(() => result.current.pickMergeKeep('b'));
    expect(result.current.merging).toBeNull();
    act(() => result.current.context.startMerge?.('a', 'b'));
    expect(result.current.merging).toEqual({ from: 'a', keep: 'b' });
    const patches = [{ id: 'a', patch: { set: { status: 'trash' } } }];
    let ok = false;
    await act(async () => {
      ok = (await result.current.context.mergeItems?.({ keep: 'b', from: 'a' }, patches)) ?? false;
    });
    expect(ok).toBe(true);
    expect(write).toHaveBeenLastCalledWith({
      kind: 'patches',
      patches,
      merge: { keep: 'b', from: 'a' },
    });
    expect(result.current.context.openItemId).toBe('b');
    write.mockResolvedValueOnce(false);
    await act(async () => {
      ok = (await result.current.context.mergeItems?.({ keep: 'b', from: 'a' }, patches)) ?? true;
    });
    expect(ok).toBe(false);
  });
});
