// @vitest-environment jsdom
// The tools running for the room (liveworkspace/docs/specs/004-index/footer-tools-menu.md "A running tool shows until
// it ends"; blueprint FM15; Work Tracker 1966): publishing and reading the running ids, when a timer's entry leaves, and
// the session tools' hook. Clocks are fake throughout.
import { act, cleanup, render, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  __resetRunningTools,
  runningSessionToolIds,
  TIME_UP_HOLD_MS,
  timerLeavesAt,
  usePublishRunningSessionTools,
  usePublishRunningTools,
  useRunningToolIds,
  useTimerRunning,
  type RunningSessionTools,
  type RunningTimer,
} from './running-tools';

const T0 = Date.UTC(2026, 11, 19, 10, 0, 0);

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(T0);
});
afterEach(() => {
  cleanup();
  __resetRunningTools();
  vi.useRealTimers();
});

function Publisher({ name, ids }: { name: string; ids: readonly string[] }) {
  usePublishRunningTools(name, ids);
  return null;
}

describe('publishing running tools', () => {
  it('reads the union of every publisher, once each, and clears a publisher as it unmounts', () => {
    const read = renderHook(() => useRunningToolIds());
    expect(read.result.current).toEqual([]);
    const a = render(<Publisher name="a" ids={['timer', 'vote']} />);
    const b = render(<Publisher name="b" ids={['vote', 'poll']} />);
    expect(read.result.current).toEqual(['timer', 'vote', 'poll']);
    a.unmount();
    expect(read.result.current).toEqual(['vote', 'poll']);
    b.rerender(<Publisher name="b" ids={[]} />);
    expect(read.result.current).toEqual([]);
  });

  it('keeps one snapshot while the ids are the same, so readers do not render again', () => {
    const p = render(<Publisher name="a" ids={['timer']} />);
    const read = renderHook(() => useRunningToolIds());
    const first = read.result.current;
    p.rerender(<Publisher name="a" ids={['timer']} />);
    expect(read.result.current).toBe(first);
  });
});

const countdown = (over: Partial<RunningTimer> = {}): RunningTimer => ({
  mode: 'countdown',
  running: true,
  durationMs: 60_000,
  anchorAt: T0 + 60_000,
  ...over,
});

describe('timerLeavesAt', () => {
  it('never ends a stopwatch, running or paused, until it is ended', () => {
    expect(timerLeavesAt({ mode: 'stopwatch', running: true, anchorAt: T0 })).toBeNull();
    expect(timerLeavesAt({ mode: 'stopwatch', running: false, frozenMs: 5_000 })).toBeNull();
  });

  it('ends a running countdown the hold after its time is up', () => {
    expect(timerLeavesAt(countdown())).toBe(T0 + 60_000 + TIME_UP_HOLD_MS);
  });

  it('keeps a countdown paused with time left, and drops one paused at zero', () => {
    const paused = countdown({ running: false, anchorAt: undefined, frozenMs: 30_000 });
    expect(timerLeavesAt(paused)).toBeNull();
    expect(timerLeavesAt(countdown({ running: false, anchorAt: undefined }))).toBeNull();
    expect(timerLeavesAt(countdown({ running: false, anchorAt: undefined, frozenMs: 0 }))).toBe(0);
    expect(
      timerLeavesAt({
        mode: 'countdown',
        running: false,
        anchorAt: undefined,
        durationMs: undefined,
      }),
    ).toBe(0);
  });
});

describe('useTimerRunning', () => {
  it('is false without a timer', () => {
    expect(renderHook(() => useTimerRunning(null)).result.current).toBe(false);
  });

  it('runs until the hold after time is up, by one timeout and no tick', () => {
    const timer = countdown();
    const { result } = renderHook(() => useTimerRunning(timer));
    expect(result.current).toBe(true);
    expect(vi.getTimerCount()).toBe(1);
    act(() => {
      vi.advanceTimersByTime(60_000 + TIME_UP_HOLD_MS - 1);
    });
    expect(result.current).toBe(true);
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(result.current).toBe(false);
  });

  it('runs again when the time is extended or started again', () => {
    let timer = countdown();
    const { result, rerender } = renderHook(() => useTimerRunning(timer));
    act(() => {
      vi.advanceTimersByTime(60_000 + TIME_UP_HOLD_MS);
    });
    expect(result.current).toBe(false);
    timer = countdown({ anchorAt: Date.now() + 30_000 });
    rerender();
    expect(result.current).toBe(true);
  });

  it('never shows a timer that arrives already over (a late joiner)', () => {
    let timer: RunningTimer | null = null;
    const seen: boolean[] = [];
    const { rerender } = renderHook(() => {
      const running = useTimerRunning(timer);
      seen.push(running);
      return running;
    });
    timer = countdown({ anchorAt: T0 - 60_000 });
    rerender();
    expect(seen.every((v) => !v)).toBe(true);
  });

  it('keeps a stopwatch running with nothing scheduled', () => {
    const { result } = renderHook(() =>
      useTimerRunning({ mode: 'stopwatch', running: true, anchorAt: T0 }),
    );
    expect(result.current).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe('the session tools', () => {
  it('names the ids running', () => {
    expect(runningSessionToolIds(true, { timer: null, vote: true, poll: true })).toEqual([
      'session-timer',
      'session-vote',
      'session-poll',
    ]);
    expect(runningSessionToolIds(false, { timer: null, vote: false })).toEqual([]);
  });

  function Session({ state }: { state: RunningSessionTools | null }) {
    usePublishRunningSessionTools(state);
    return null;
  }

  it('publishes a timer from its start until its time is up, then nothing', () => {
    const read = renderHook(() => useRunningToolIds());
    const s = render(<Session state={{ timer: null, vote: false }} />);
    expect(read.result.current).toEqual([]);
    s.rerender(<Session state={{ timer: countdown(), vote: false }} />);
    expect(read.result.current).toEqual(['session-timer']);
    act(() => {
      vi.advanceTimersByTime(60_000 + TIME_UP_HOLD_MS);
    });
    expect(read.result.current).toEqual([]);
  });

  it('publishes a vote and a poll while they run, and nothing with no strip', () => {
    const read = renderHook(() => useRunningToolIds());
    const s = render(<Session state={{ timer: null, vote: true, poll: true }} />);
    expect(read.result.current).toEqual(['session-vote', 'session-poll']);
    s.rerender(<Session state={null} />);
    expect(read.result.current).toEqual([]);
  });
});
