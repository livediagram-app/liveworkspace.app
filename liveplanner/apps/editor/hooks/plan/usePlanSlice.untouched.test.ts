// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { ITEM_TYPES, type Item } from '@liveplanner/items';
import { usePlanSlice } from './usePlanSlice';
import type { ItemUndoStep } from './item-undo-journal';
import type { WriteOptions } from './usePlanItems';

// docs/specs/026-plan/plan-board.md "A card just made opens at once" (Work Tracker 1642): a card made by a chip drag,
// a palette drop or a Gantt Add Card that is still untouched when its panel closes is removed, its making taken out of
// the undo timeline, as if it was never added. One with a title typed, or that anyone else changed, stays.
const { track } = vi.hoisted(() => ({ track: vi.fn() }));
vi.mock('@/lib/telemetry', () => ({ track, titleCaseType: (t: string) => t }));

const me = { id: 'me', name: 'Me', color: '#000000' };
const them = { id: 'them', name: 'Them', color: '#ffffff' };
const made = (id: string, over: Partial<Item> = {}): Item => ({
  id,
  type: 'task',
  key: 1,
  rank: 'a',
  fields: { title: 'New task', status: 'todo' },
  rev: 1,
  createdAt: 0,
  updatedAt: 0,
  createdBy: me,
  updatedBy: me,
  ...over,
});

function setup() {
  const items = new Map<string, Item>();
  const steps = new Map<string, ItemUndoStep>();
  // Applies a create as the store does (rev 1) and hands the timeline's step to `onStep`.
  const write = vi.fn(
    async (w: { kind: string; creates?: { id?: string }[] }, opts?: WriteOptions) => {
      if (w.kind === 'create')
        for (const c of w.creates ?? []) {
          const step: ItemUndoStep = { undo: vi.fn(), redo: vi.fn() };
          items.set(c.id!, made(c.id!));
          steps.set(c.id!, step);
          opts?.onStep?.(step);
        }
      return true;
    },
  );
  const writeQuiet = vi.fn(async () => true);
  const dropUndo = vi.fn();
  const planItems = {
    items,
    status: 'ready',
    self: me,
    refetch: vi.fn(),
    write,
    writeQuiet,
    dropUndo,
    practiceIds: new Set<string>(),
    capturesPractice: () => false,
  } as never;
  const { result } = renderHook(() =>
    usePlanSlice({
      planItems,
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
  const add = async (
    id: string,
    extra: { draft?: boolean; template?: string } = { draft: true },
  ) => {
    await act(async () => {
      await result.current.context.addItem({
        id,
        type: 'task',
        fields: { title: 'New task' },
        status: 'todo',
        after: null,
        ...extra,
      });
      result.current.context.openNewItem(id);
    });
  };
  // The discard waits a task for the panel's fields to save what is still being typed.
  // Two macrotasks: discardUntouched waits for the draft's write (a microtask) and then one macrotask of its own, so
  // a single setTimeout queued at the close can fire before the discard's and miss the delete.
  const tick = () => new Promise((r) => setTimeout(r, 0));
  const settle = () =>
    act(async () => {
      await tick();
      await tick();
    });
  return { result, items, steps, write, writeQuiet, dropUndo, add, settle };
}

afterEach(() => vi.clearAllMocks());

describe('a card just made, closed untouched', () => {
  it('is removed as it closes, its making gone from undo and redo', async () => {
    const s = setup();
    await s.add('n1');
    act(() => s.result.current.closeItem());
    await s.settle();
    expect(s.writeQuiet).toHaveBeenCalledWith({ kind: 'delete', id: 'n1' });
    expect(s.dropUndo).toHaveBeenCalledWith(s.steps.get('n1'));
    // Card Created was counted as it was made; this is its matching discard.
    expect(track).toHaveBeenCalledWith('Plan', 'Added', 'task');
    expect(track).toHaveBeenCalledWith('Plan', 'Removed', 'UntouchedCard');
  });

  it('is removed when another card opens instead, and only once', async () => {
    const s = setup();
    await s.add('n1');
    act(() => s.result.current.context.openItem('other'));
    await s.settle();
    act(() => s.result.current.closeItem());
    await s.settle();
    expect(s.writeQuiet).toHaveBeenCalledTimes(1);
    expect(s.writeQuiet).toHaveBeenCalledWith({ kind: 'delete', id: 'n1' });
  });

  it('stays once a title is typed', async () => {
    const s = setup();
    await s.add('n1');
    s.items.set('n1', made('n1', { rev: 2, fields: { title: 'Fix login', status: 'todo' } }));
    act(() => s.result.current.closeItem());
    await s.settle();
    expect(s.writeQuiet).not.toHaveBeenCalled();
    expect(s.dropUndo).not.toHaveBeenCalled();
  });

  it('stays when its title is still saving as it closes (typed, then Escape at once)', async () => {
    const s = setup();
    await s.add('n1');
    // Escape closes the panel first; the title field saves its typing as it unmounts, after the close, and the
    // store has not raised the card's rev yet.
    act(() => {
      s.result.current.closeItem();
      void s.result.current.context.patchItem('n1', { set: { title: 'Launch plan' } });
    });
    await s.settle();
    expect(s.writeQuiet).not.toHaveBeenCalled();
    expect(s.dropUndo).not.toHaveBeenCalled();
  });

  it('stays when its title saves just after the close, in the next task', async () => {
    const s = setup();
    await s.add('n1');
    act(() => s.result.current.closeItem());
    await act(async () => {
      await Promise.resolve();
      void s.result.current.context.patchItem('n1', { set: { title: 'Launch plan' } });
    });
    await s.settle();
    expect(s.writeQuiet).not.toHaveBeenCalled();
  });

  it('leaves the field being typed in first, so what it saves on leaving it is kept', async () => {
    const s = setup();
    await s.add('n1');
    // A Number box saves as it is left; Escape and Back close the panel with the focus still in it.
    const box = document.createElement('input');
    document.body.append(box);
    box.addEventListener(
      'blur',
      () => void s.result.current.context.patchItem('n1', { set: { cf1: Number(box.value) } }),
    );
    box.focus();
    box.value = '12';
    act(() => s.result.current.closeItem());
    box.remove();
    await s.settle();
    expect(s.write).toHaveBeenCalledWith(
      expect.objectContaining({ kind: 'patch', patch: { set: { cf1: 12 } } }),
    );
    expect(s.writeQuiet).not.toHaveBeenCalled();
  });

  it('stays when a collaborator touched it before it closed', async () => {
    const s = setup();
    await s.add('n1');
    // Someone else set its assignee while it was open: its title is still the new-card title, but it was changed.
    s.items.set(
      'n1',
      made('n1', {
        rev: 2,
        updatedBy: them,
        fields: { title: 'New task', status: 'todo', assignee: them },
      }),
    );
    act(() => s.result.current.closeItem());
    await s.settle();
    expect(s.writeQuiet).not.toHaveBeenCalled();
    expect(s.dropUndo).not.toHaveBeenCalled();
    expect(track).not.toHaveBeenCalledWith('Plan', 'Removed', 'UntouchedCard');
  });

  it('is left alone when it is already gone (deleted, or its making undone)', async () => {
    const s = setup();
    await s.add('n1');
    s.items.delete('n1');
    act(() => s.result.current.closeItem());
    await s.settle();
    expect(s.writeQuiet).not.toHaveBeenCalled();
  });

  it('never removes a card made to be named some other way (New {Type}, a template)', async () => {
    const s = setup();
    await s.add('n1', {});
    act(() => s.result.current.closeItem());
    await s.settle();
    await s.add('n2', { template: 'tp-bug' });
    act(() => s.result.current.closeItem());
    await s.settle();
    expect(s.writeQuiet).not.toHaveBeenCalled();
  });
});

// docs/specs/026-plan/item-types.md "Telemetry": a template counts as used when a card is made from it, never on a pick.
describe('the card template counter', () => {
  it('counts once per card made from a template, and not for a blank card', async () => {
    const s = setup();
    await s.add('n1', { template: 'tp-bug' });
    await s.add('n2', {});
    expect(track.mock.calls.filter((c) => c[1] === 'Used')).toEqual([
      ['Plan', 'Used', 'CardTemplate'],
    ]);
  });
});
