import { describe, expect, it, vi } from 'vitest';
import { loadResyncTabs, olderThanOwnSave } from './resync-own-saves';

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
