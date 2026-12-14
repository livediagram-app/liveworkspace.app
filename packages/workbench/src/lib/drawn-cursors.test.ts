import { describe, expect, it, vi } from 'vitest';
import { drawnCursorIds, setDrawnCursors, subscribeDrawnCursors } from './drawn-cursors';

// peer-activity.md "One name per person": whose cursors this screen draws, for the reveal's name tag.
describe('drawn cursors', () => {
  it('joins every list, tells only when one comes or goes, and forgets a list that clears', () => {
    const a = {};
    const b = {};
    const heard = vi.fn();
    const off = subscribeDrawnCursors(heard);
    setDrawnCursors(a, ['p1', 'p2']);
    setDrawnCursors(b, ['p2', 'p3']);
    expect([...drawnCursorIds()].sort()).toEqual(['p1', 'p2', 'p3']);
    expect(heard).toHaveBeenCalledTimes(2);
    const before = drawnCursorIds();
    setDrawnCursors(a, ['p2', 'p1']);
    setDrawnCursors(b, ['p3']);
    expect(drawnCursorIds()).toBe(before);
    expect(heard).toHaveBeenCalledTimes(2);
    setDrawnCursors(a, []);
    setDrawnCursors(b, []);
    expect(drawnCursorIds().size).toBe(0);
    off();
  });
});
