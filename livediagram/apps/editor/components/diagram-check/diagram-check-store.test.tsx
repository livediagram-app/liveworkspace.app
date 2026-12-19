// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Tab } from '@livediagram/document';

// Diagram Check's background look (docs/specs/008-canvas/diagram-check.md "How it checks"): only once the tab has
// been still for CHECK_SETTLE_MS and the browser is idle; each edit restarts the wait; a fix looks again at once.

const engine = vi.hoisted(() => ({
  checkTab: vi.fn((tab: Tab) => ({ empty: false, problems: [], suggestions: [], of: tab.id })),
}));
vi.mock('./diagram-check-engine', () => ({ checkTab: engine.checkTab }));

import {
  CHECK_SETTLE_MS,
  recheckNow,
  resetDiagramCheck,
  useDiagramCheck,
  useDiagramCheckRunner,
} from './diagram-check-store';

const tabOf = (id: string) => ({ id, name: id, elements: [] }) as unknown as Tab;

function useBoth(tab: Tab | null) {
  useDiagramCheckRunner(tab);
  return useDiagramCheck();
}

beforeEach(() => {
  vi.useFakeTimers();
  engine.checkTab.mockClear();
});
afterEach(() => {
  cleanup();
  resetDiagramCheck();
  vi.useRealTimers();
});

const settle = async (ms = CHECK_SETTLE_MS) => {
  await act(async () => {
    vi.advanceTimersByTime(ms);
    await vi.runAllTimersAsync();
  });
};

describe('useDiagramCheckRunner', () => {
  it('checks the tab once it has been still, then publishes it', async () => {
    const { result } = renderHook(({ tab }) => useBoth(tab), {
      initialProps: { tab: tabOf('t1') },
    });
    expect(result.current).toBeNull();
    await settle();
    expect(engine.checkTab).toHaveBeenCalledTimes(1);
    expect(result.current?.tabId).toBe('t1');
  });

  it('restarts the wait on each edit, so a drag in progress is never checked', async () => {
    const { rerender } = renderHook(({ tab }) => useBoth(tab), {
      initialProps: { tab: tabOf('t1') },
    });
    for (let i = 0; i < 5; i++) {
      act(() => {
        vi.advanceTimersByTime(CHECK_SETTLE_MS - 100);
      });
      rerender({ tab: tabOf('t1') });
    }
    expect(engine.checkTab).not.toHaveBeenCalled();
    await settle();
    expect(engine.checkTab).toHaveBeenCalledTimes(1);
  });

  it('looks again at once when asked (after a fix)', async () => {
    const tab = tabOf('t1');
    renderHook(() => useBoth(tab));
    await act(async () => {
      recheckNow();
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(engine.checkTab).toHaveBeenCalled();
  });

  it('uses the idle callback where the browser has one', async () => {
    const idle = vi.fn((run: () => void) => {
      run();
      return 7;
    });
    const cancel = vi.fn();
    Object.assign(window, { requestIdleCallback: idle, cancelIdleCallback: cancel });
    try {
      const tab = tabOf('t1');
      const { unmount } = renderHook(() => useBoth(tab));
      await settle();
      expect(idle).toHaveBeenCalled();
      unmount();
      expect(cancel).toHaveBeenCalledWith(7);
    } finally {
      Object.assign(window, { requestIdleCallback: undefined, cancelIdleCallback: undefined });
    }
  });

  it('empties the store when nothing is checked, and asking then does nothing', async () => {
    const initialProps: { tab: Tab | null } = { tab: tabOf('t1') };
    const { result, rerender } = renderHook(({ tab }) => useBoth(tab), { initialProps });
    await settle();
    expect(result.current).not.toBeNull();
    rerender({ tab: null });
    expect(result.current).toBeNull();
    recheckNow();
  });

  it('drops a check that lands after the runner has gone', async () => {
    const tab = tabOf('t1');
    const { unmount } = renderHook(() => useBoth(tab));
    act(() => recheckNow());
    unmount();
    await act(async () => {
      await vi.runAllTimersAsync();
    });
    const { result } = renderHook(() => useDiagramCheck());
    expect(result.current).toBeNull();
  });
});
