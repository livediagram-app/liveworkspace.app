import { describe, expect, it, vi } from 'vitest';
import { loadResyncTabs, olderThanOwnSave, opAsSaved } from './resync-own-saves';

// A resync's tab fetches against this editor's own saves (each product's resync-without-reload.md "A copy older
// than this editor's own save is not applied").
const copy = (id: string, rev: number) => ({ tab: { id }, rev });

describe('olderThanOwnSave', () => {
  it('is true only for a copy older than a revision this editor saved', () => {
    const saved = new Map([['a', 5]]);
    const savedRevOf = (id: string) => saved.get(id);
    expect(olderThanOwnSave(copy('a', 4), savedRevOf)).toBe(true);
    expect(olderThanOwnSave(copy('a', 5), savedRevOf)).toBe(false);
    expect(olderThanOwnSave(copy('a', 6), savedRevOf)).toBe(false);
    // A tab never saved here: any copy is news.
    expect(olderThanOwnSave(copy('b', 0), savedRevOf)).toBe(false);
  });
});

describe('loadResyncTabs', () => {
  it('fetches each tab once when no copy is older than its own save', async () => {
    const load = vi.fn(async (id: string) => copy(id, 3));
    const out = await loadResyncTabs(['a', 'b'], load, () => 3);
    expect(out).toEqual([copy('a', 3), copy('b', 3)]);
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('fetches once more a copy that a save from here overtook while it was on the wire', async () => {
    const saved = new Map<string, number>();
    let stored = 4;
    const load = vi.fn(async (id: string) => {
      const answer = copy(id, id === 'a' ? stored : 2);
      // The save of `a` lands after its fetch was read: the copy is the pre-save one.
      if (id === 'a' && stored === 4) {
        stored = 5;
        saved.set('a', 5);
      }
      return answer;
    });
    const out = await loadResyncTabs(['a', 'b'], load, (id) => saved.get(id));
    expect(out).toEqual([copy('a', 5), copy('b', 2)]);
    expect(load.mock.calls.map(([id]) => id)).toEqual(['a', 'b', 'a']);
  });

  it('hands back a copy still older after the second fetch, for the apply to leave out, and a failed one as null', async () => {
    const load = vi.fn(async (id: string) => (id === 'a' ? copy('a', 4) : null));
    const out = await loadResyncTabs(['a', 'b'], load, () => 6);
    expect(out).toEqual([copy('a', 4), null]);
    expect(load).toHaveBeenCalledTimes(3);
  });
});

describe('opAsSaved', () => {
  const el = (id: string, x: number, note?: string) => ({
    id,
    type: 'box',
    x,
    ...(note === undefined ? {} : { note }),
  });
  it("puts a peer's change as it stands in the save baseline", () => {
    const op = { kind: 'update' as const, element: el('a', 1) };
    // Nothing saved here since: the baseline holds the op itself.
    expect(opAsSaved(op, [el('a', 1)])).toEqual({ kind: 'add', element: el('a', 1), at: 0 });
    // Changed here again and saved.
    expect(opAsSaved(op, [el('a', 2)])).toEqual({ kind: 'add', element: el('a', 2), at: 0 });
    // Deleted here since, and a deleted one put back here.
    expect(opAsSaved(op, [])).toEqual({ kind: 'remove', id: 'a' });
    expect(opAsSaved({ kind: 'remove', id: 'a' }, [el('b', 0), el('a', 2)])).toEqual({
      kind: 'add',
      element: el('a', 2),
      at: 1,
    });
    // An added one keeps the place its op gave it.
    expect(opAsSaved({ kind: 'add', element: el('a', 1), at: 7 }, [el('a', 1)])).toMatchObject({
      at: 7,
    });
  });

  it("keeps a Participant's change to the fields it names", () => {
    const op = { kind: 'patch' as const, id: 'a', set: { note: 'one', x: 1 }, clear: ['old'] };
    expect(opAsSaved(op, [el('a', 3)])).toEqual({
      kind: 'patch',
      id: 'a',
      set: { x: 3 },
      clear: ['note', 'old'],
    });
  });

  it('leaves an order, and an op with no baseline, as they came', () => {
    const order = { kind: 'reorder' as const, ids: ['b', 'a'] };
    expect(opAsSaved(order, [])).toBe(order);
    const gone = { kind: 'remove' as const, id: 'a' };
    expect(opAsSaved(gone, undefined)).toBe(gone);
  });
});
