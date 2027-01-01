// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { awaySince, watchRoom } from '../../lib/away-edits';
import { useResyncRetry, type ResyncMissed, type ResyncScope } from './useResyncRetry';

// Each product's docs/specs/012-collaboration/resync-without-reload.md "A tab that can't be read is read again" and "Work
// done while disconnected".

const NONE: ResyncMissed = { tabIds: [], list: false };
function setUp(...answers: ResyncMissed[]) {
  const run = vi.fn<(scope?: ResyncScope) => Promise<ResyncMissed>>(
    async () => answers.shift() ?? NONE,
  );
  const catchUpRef = { current: null as ((tabId: string) => Promise<boolean>) | null };
  const view = renderHook(() => useResyncRetry(run, catchUpRef));
  return {
    run,
    catchUpRef,
    resync: (scope?: ResyncScope) => act(() => view.result.current(scope)),
    view,
  };
}
const later = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

describe('useResyncRetry', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('reads again what a run missed, later each time, until it is read', async () => {
    const { run, resync } = setUp({ tabIds: ['a'], list: false }, { tabIds: ['a'], list: false });
    await resync();
    await later(2_000);
    await later(4_000);
    await later(60_000);
    expect(run.mock.calls).toEqual([
      [undefined],
      [{ tabIds: ['a'], again: true }],
      [{ tabIds: ['a'], again: true }],
    ]);
  });

  it('reads the whole item again when its list was missed, as joining does', async () => {
    const { run, resync } = setUp({ tabIds: [], list: true });
    await resync({ joined: true });
    await later(2_000);
    expect(run.mock.calls).toEqual([[{ joined: true }], [{ again: true }]]);
  });

  it('needs no save to answer', async () => {
    const run = vi.fn(async () => NONE);
    const view = renderHook(() => useResyncRetry(run));
    await act(() => view.result.current());
    expect(run).toHaveBeenCalledOnce();
  });

  it('stops with the editor, and asks once however many runs missed something', async () => {
    const { run, resync, view } = setUp(
      { tabIds: ['a'], list: false },
      { tabIds: ['a'], list: false },
    );
    await resync();
    await resync();
    view.unmount();
    await later(60_000);
    expect(run).toHaveBeenCalledTimes(2);
  });

  it('answers a refused save by whether the tab was read', async () => {
    const { catchUpRef, view } = setUp(NONE, { tabIds: ['a'], list: false });
    await act(async () => expect(await catchUpRef.current!('a')).toBe(true));
    await act(async () => expect(await catchUpRef.current!('a')).toBe(false));
    view.unmount();
    await later(60_000);
  });

  it('is away from a drop to a whole read after it, and so is a read that finishes that one', async () => {
    const room = watchRoom();
    room.joined();
    room.dropped();
    const { run, resync, catchUpRef } = setUp(NONE, { tabIds: ['a'], list: false });
    // One tab read for a refused save is not the catch-up.
    await act(async () => void (await catchUpRef.current!('b')));
    expect(awaySince()).toBeGreaterThan(0);
    await resync();
    expect(awaySince()).toBe(0);
    await later(2_000);
    await resync();
    expect(run.mock.calls).toEqual([
      [{ tabIds: ['b'], away: true }],
      [{ away: true }],
      [{ tabIds: ['a'], again: true, away: true }],
      [undefined],
    ]);
    room.leave();
  });
});
