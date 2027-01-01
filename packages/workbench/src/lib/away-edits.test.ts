// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  awaySince,
  MINE_LATER,
  noteRoomCaughtUp,
  onEditLeft,
  sayEditLeft,
  sideOf,
  watchRoom,
} from './away-edits';

// Each product's docs/specs/012-collaboration/resync-without-reload.md "Work done while disconnected".

describe('watchRoom', () => {
  it('is away from a drop of a room that was joined to its catch-up, or to leaving it', () => {
    const room = watchRoom();
    room.dropped();
    expect(awaySince()).toBe(0);
    room.joined();
    room.dropped();
    const first = awaySince();
    expect(first).toBeGreaterThan(0);
    // The tries that fail meanwhile are no new drop.
    room.dropped();
    expect(awaySince()).toBe(first);
    expect(sideOf().keep).toBe('theirs');
    noteRoomCaughtUp();
    expect([awaySince(), sideOf().keep]).toEqual([0, 'mine']);
    room.joined();
    room.dropped();
    room.leave();
    expect(awaySince()).toBe(0);
    room.dropped();
    expect(awaySince()).toBe(0);
  });

  it('takes the browser going offline as a drop, until the room is left', () => {
    const room = watchRoom();
    room.joined();
    window.dispatchEvent(new Event('offline'));
    expect(awaySince()).toBeGreaterThan(0);
    room.leave();
    room.joined();
    window.dispatchEvent(new Event('offline'));
    expect(awaySince()).toBe(0);
  });

  it('stays away when the room dropped again during the catch-up after an earlier drop', () => {
    const room = watchRoom();
    room.joined();
    room.dropped();
    const first = awaySince();
    room.joined();
    room.dropped();
    noteRoomCaughtUp(first);
    expect(awaySince()).toBeGreaterThan(first);
    room.leave();
  });
});

describe('sayEditLeft', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('says once, soon, for everything that gave way together, and again later', () => {
    const told = vi.fn();
    const stop = onEditLeft(told);
    sayEditLeft();
    sideOf(true).leave('x', 1);
    expect(told).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    sayEditLeft();
    vi.advanceTimersByTime(100);
    expect(told).toHaveBeenCalledOnce();
    vi.advanceTimersByTime(2_000);
    sayEditLeft();
    vi.advanceTimersByTime(1);
    expect(told).toHaveBeenCalledTimes(2);
    MINE_LATER.leave('x', 1);
    vi.advanceTimersByTime(5_000);
    expect(told).toHaveBeenCalledTimes(2);
    stop();
  });
});

describe('watchForGap', () => {
  it('tells of a room gone at the time, and of one that dropped and came back since', async () => {
    const { watchForGap, watchRoom, noteRoomCaughtUp } = await import('./away-edits');
    const room = watchRoom();
    room.joined();
    const before = watchForGap();
    expect(before()).toBe(false);
    room.dropped();
    const during = watchForGap();
    expect([before(), during()]).toEqual([true, true]);
    noteRoomCaughtUp();
    expect([before(), during(), watchForGap()()]).toEqual([true, true, false]);
    room.leave();
  });
});
