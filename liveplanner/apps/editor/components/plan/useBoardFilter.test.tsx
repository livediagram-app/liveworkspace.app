// @vitest-environment jsdom
// The board's filter, shared and kept (docs/specs/026-plan/board-widgets.md "The board's filter"; Work Tracker 842):
// two people on one board converge on one filter, a remount (a tab switch, a reload) shows it again, typing is written
// once it pauses, and a Viewer only sees it.
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BOARD_FILTER_TYPING_MS, type BoardFilter } from '@liveplanner/items';
import { filterIsOwn } from './board-filter-own';
import { useBoardFilter } from './useBoardFilter';

const NO_FINISHED: readonly string[] = [];

// One board's stored set-up, as the room keeps it for everyone: each write lands, and every client re-reads it.
function sharedBoard() {
  let stored: BoardFilter | undefined;
  const listeners = new Set<() => void>();
  const writes: (BoardFilter | undefined)[] = [];
  return {
    get: () => stored,
    writes,
    write: (f: BoardFilter | undefined) => {
      stored = f;
      writes.push(f);
      for (const l of listeners) l();
    },
    listen: (l: () => void) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
  };
}

// One person with the board open: their id and whether they may change the filter.
// `own`: a guest's board id (no account), whose filter is their own (Work Tracker 1890).
function client(
  board: ReturnType<typeof sharedBoard>,
  mine: string,
  canChange = true,
  own: string | null = null,
) {
  const hook = renderHook(
    ({ stored }) =>
      useBoardFilter({
        stored,
        mine,
        today: 20_000,
        soonDays: 2,
        finished: NO_FINISHED,
        canChange,
        write: board.write,
        own,
      }),
    { initialProps: { stored: board.get() } },
  );
  const stop = board.listen(() => hook.rerender({ stored: board.get() }));
  return { ...hook, stop };
}

describe('useBoardFilter', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    localStorage.clear();
  });

  it('two people on one board converge: a chip or Only Mine one presses shows for the other at once', () => {
    const board = sharedBoard();
    const ann = client(board, 'ann');
    const bob = client(board, 'bob');
    act(() => ann.result.current.setQuick({ type: 'bug', mine: 'ann' }));
    // Only Mine is shared on or off; each sees their own cards.
    expect(ann.result.current.quick).toEqual({ type: 'bug', mine: 'ann' });
    expect(bob.result.current.quick).toEqual({ type: 'bug', mine: 'bob' });
    act(() => bob.result.current.setQuick({}));
    expect(ann.result.current.quick).toEqual({});
    expect(board.get()).toBeUndefined();
  });

  it('writes typing once it pauses, never per keystroke, showing the draft meanwhile', () => {
    const board = sharedBoard();
    const ann = client(board, 'ann');
    const bob = client(board, 'bob');
    for (const text of ['l', 'lo', 'log', 'login ']) {
      act(() => ann.result.current.setQuick({ ...ann.result.current.quick, text }));
    }
    expect(ann.result.current.quick.text).toBe('login ');
    expect(board.writes).toHaveLength(0);
    expect(bob.result.current.quick).toEqual({});
    act(() => {
      vi.advanceTimersByTime(BOARD_FILTER_TYPING_MS);
    });
    expect(board.writes).toEqual([{ text: 'login ' }]);
    // The trailing space survives the round trip, so the next word is typed on.
    expect(ann.result.current.quick.text).toBe('login ');
    expect(bob.result.current.quick.text).toBe('login ');
  });

  it('writes waiting words with the next press, in one write', () => {
    const board = sharedBoard();
    const ann = client(board, 'ann');
    act(() => ann.result.current.setQuick({ text: 'api' }));
    act(() => ann.result.current.setQuick({ ...ann.result.current.quick, priority: 'high' }));
    expect(board.writes).toEqual([{ text: 'api', priority: 'high' }]);
    act(() => {
      vi.advanceTimersByTime(BOARD_FILTER_TYPING_MS);
    });
    expect(board.writes).toHaveLength(1);
  });

  it('is there again after a tab switch or a reload (a remount reads the kept filter)', () => {
    const board = sharedBoard();
    const ann = client(board, 'ann');
    act(() => ann.result.current.setQuick({ filters: [{ by: 'type', key: 'bug' }] }));
    ann.stop();
    ann.unmount();
    const again = client(board, 'ann');
    expect(again.result.current.quick).toEqual({ filters: [{ by: 'type', key: 'bug' }] });
  });

  it('writes the words still waiting when the board leaves the screen mid-word', () => {
    const board = sharedBoard();
    const ann = client(board, 'ann');
    act(() => ann.result.current.setQuick({ text: 'half' }));
    ann.stop();
    ann.unmount();
    expect(board.writes).toEqual([{ text: 'half' }]);
    // Nothing waiting: leaving writes nothing.
    const bob = client(board, 'bob');
    bob.unmount();
    expect(board.writes).toHaveLength(1);
  });

  it('Show All clears the board at once, words and chips, with no pause to wait for', () => {
    const board = sharedBoard();
    const ann = client(board, 'ann');
    const bob = client(board, 'bob');
    act(() => ann.result.current.setQuick({ text: 'zzz', priority: 'high' }));
    act(() => ann.result.current.setQuick({ text: 'zzz' }));
    board.writes.length = 0;
    act(() => bob.result.current.showAll());
    expect(board.writes).toEqual([undefined]);
    expect(ann.result.current.quick).toEqual({});
  });

  it("a Viewer sees the board's filter and cannot change it", () => {
    const board = sharedBoard();
    board.write({ text: 'login', mine: true });
    board.writes.length = 0;
    const viewer = client(board, 'val', false);
    expect(viewer.result.current.quick).toEqual({ text: 'login', mine: 'val' });
    act(() => viewer.result.current.setQuick({}));
    act(() => viewer.result.current.showAll());
    act(() => viewer.result.current.setQuick({ text: 'x', mine: 'val' }));
    act(() => {
      vi.advanceTimersByTime(BOARD_FILTER_TYPING_MS);
    });
    expect(board.writes).toHaveLength(0);
    expect(viewer.result.current.quick).toEqual({ text: 'login', mine: 'val' });
  });

  // Work Tracker 1890: filter words a guest typed were saved for everyone on the board.
  describe('a guest (no account)', () => {
    it('types a filter that stays theirs: the other client never sees it, and nothing is written', () => {
      const board = sharedBoard();
      const guest = client(board, 'gus', true, 'board-1');
      const ann = client(board, 'ann');
      act(() => guest.result.current.setQuick({ text: 'login' }));
      act(() => {
        vi.advanceTimersByTime(BOARD_FILTER_TYPING_MS);
      });
      act(() => guest.result.current.setQuick({ ...guest.result.current.quick, priority: 'high' }));
      expect(guest.result.current.quick).toEqual({ text: 'login', priority: 'high' });
      expect(board.writes).toEqual([]);
      expect(ann.result.current.quick).toEqual({});
      // Leaving mid-word writes nothing to the board either.
      act(() => guest.result.current.setQuick({ text: 'half' }));
      guest.stop();
      guest.unmount();
      expect(board.writes).toEqual([]);
      expect(ann.result.current.quick).toEqual({});
    });

    it("sees the board's filter until they change it, then keeps their own after a remount", () => {
      const board = sharedBoard();
      const ann = client(board, 'ann');
      act(() => ann.result.current.setQuick({ type: 'bug' }));
      const guest = client(board, 'gus', true, 'board-1');
      expect(guest.result.current.quick).toEqual({ type: 'bug' });
      act(() => guest.result.current.setQuick({ priority: 'low' }));
      expect(guest.result.current.quick).toEqual({ priority: 'low' });
      // A teammate's change goes on reaching everyone with an account, not the guest's own screen.
      act(() => ann.result.current.setQuick({ type: 'task' }));
      expect(guest.result.current.quick).toEqual({ priority: 'low' });
      guest.stop();
      guest.unmount();
      const again = client(board, 'gus', true, 'board-1');
      expect(again.result.current.quick).toEqual({ priority: 'low' });
      // Show All clears their own, not the board's.
      act(() => again.result.current.showAll());
      expect(again.result.current.quick).toEqual({});
      expect(ann.result.current.quick).toEqual({ type: 'task' });
      expect(board.get()).toEqual({ type: 'task' });
      const third = client(board, 'gus', true, 'board-1');
      expect(third.result.current.quick).toEqual({});
    });

    it('keeps each board its own, and reads a broken kept value as none', () => {
      const board = sharedBoard();
      board.write({ text: 'shared' });
      const one = client(board, 'gus', true, 'board-1');
      act(() => one.result.current.setQuick({ text: 'mine' }));
      act(() => {
        vi.advanceTimersByTime(BOARD_FILTER_TYPING_MS);
      });
      const two = client(board, 'gus', true, 'board-2');
      expect(two.result.current.quick).toEqual({ text: 'shared' });
      localStorage.setItem('liveplanner:board-filter-own:board-3', '{not json');
      expect(client(board, 'gus', true, 'board-3').result.current.quick).toEqual({
        text: 'shared',
      });
      localStorage.setItem('liveplanner:board-filter-own:board-4', '{"evil":1}');
      expect(client(board, 'gus', true, 'board-4').result.current.quick).toEqual({
        text: 'shared',
      });
    });

    it('reads the other board’s own filter when another board takes its place, and shares once signed in', () => {
      const board = sharedBoard();
      board.write({ text: 'shared' });
      localStorage.setItem('liveplanner:board-filter-own:board-2', '{"priority":"low"}');
      const first: { own: string | null } = { own: 'board-1' };
      const hook = renderHook(
        ({ own }) =>
          useBoardFilter({
            stored: board.get(),
            mine: 'gus',
            today: 20_000,
            soonDays: 2,
            finished: NO_FINISHED,
            canChange: true,
            write: board.write,
            own,
          }),
        { initialProps: first },
      );
      expect(hook.result.current.quick).toEqual({ text: 'shared' });
      hook.rerender({ own: 'board-2' });
      expect(hook.result.current.quick).toEqual({ priority: 'low' });
      // Signed in: the board's filter again, and changes written for everyone.
      hook.rerender({ own: null });
      expect(hook.result.current.quick).toEqual({ text: 'shared' });
      board.writes.length = 0;
      act(() => hook.result.current.setQuick({ type: 'bug' }));
      expect(board.writes).toEqual([{ type: 'bug' }]);
    });

    it('a guest Viewer still only reads', () => {
      const board = sharedBoard();
      board.write({ text: 'login' });
      board.writes.length = 0;
      const viewer = client(board, 'val', false, 'board-1');
      act(() => viewer.result.current.setQuick({ text: 'x' }));
      act(() => viewer.result.current.showAll());
      expect(viewer.result.current.quick).toEqual({ text: 'login' });
      expect(localStorage.getItem('liveplanner:board-filter-own:board-1')).toBeNull();
    });
  });

  // The plan's owner is never a guest here: a This Browser plan's owner, with no account, shares their filter live.
  describe('who works their own filter', () => {
    const who = { authLoaded: true, accountUserId: null, hydrated: true, isOwner: false };

    it('is someone opening another person’s plan without an account', () => {
      expect(filterIsOwn(who)).toBe(true);
    });

    it('is never the plan’s owner, an account, or anyone before sign-in and the plan have loaded', () => {
      expect(filterIsOwn({ ...who, isOwner: true })).toBe(false);
      expect(filterIsOwn({ ...who, accountUserId: 'user_a' })).toBe(false);
      expect(filterIsOwn({ ...who, authLoaded: false })).toBe(false);
      expect(filterIsOwn({ ...who, hydrated: false })).toBe(false);
    });

    it('a This Browser plan’s owner without an account shares their filter with the guest who joined', () => {
      const board = sharedBoard();
      const owner = client(
        board,
        'olga',
        true,
        filterIsOwn({ ...who, isOwner: true }) ? 'board-1' : null,
      );
      const guest = client(board, 'gus', true, filterIsOwn(who) ? 'board-1' : null);
      act(() => owner.result.current.setQuick({ priority: 'high' }));
      expect(board.writes).toEqual([{ priority: 'high' }]);
      expect(guest.result.current.quick).toEqual({ priority: 'high' });
      act(() => guest.result.current.setQuick({ text: 'mine' }));
      act(() => {
        vi.advanceTimersByTime(BOARD_FILTER_TYPING_MS);
      });
      expect(board.writes).toHaveLength(1);
      expect(owner.result.current.quick).toEqual({ priority: 'high' });
    });
  });
});
