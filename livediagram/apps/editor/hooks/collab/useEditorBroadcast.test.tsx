// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { RoomOutgoing } from '@livediagram/api-schema';
import { useEditorBroadcast } from './useEditorBroadcast';

type Deps = Parameters<typeof useEditorBroadcast>[0];

afterEach(() => vi.restoreAllMocks());

function setup(overrides: Partial<Deps> = {}) {
  const sent: RoomOutgoing[] = [];
  const deps: Deps = {
    roomRef: { current: { send: (m: RoomOutgoing) => void sent.push(m) } },
    hydrated: true,
    documentId: 'd1',
    documentShareable: true,
    documentTeamId: null,
    activeId: 'tab1',
    canvasTool: 'laser',
    cursorsHidden: false,
    ...overrides,
  };
  const hook = renderHook((d: Deps) => useEditorBroadcast(d), { initialProps: deps });
  return { hook, deps, sent };
}

describe('useEditorBroadcast laser trail', () => {
  it('draws the local trail and clears it on a tool or tab change', () => {
    let now = 1000;
    vi.spyOn(performance, 'now').mockImplementation(() => (now += 100));
    const { hook, deps } = setup();
    act(() => {
      hook.result.current.broadcastLaser(1, 2);
      hook.result.current.broadcastLaser(3, 4);
    });
    expect(hook.result.current.localLaserTrail.map((p) => [p.x, p.y])).toEqual([
      [1, 2],
      [3, 4],
    ]);
    hook.rerender({ ...deps, activeId: 'tab2' });
    expect(hook.result.current.localLaserTrail).toEqual([]);
    act(() => hook.result.current.broadcastLaser(5, 6));
    expect(hook.result.current.localLaserTrail).toHaveLength(1);
    hook.rerender({ ...deps, activeId: 'tab2', canvasTool: 'select' });
    expect(hook.result.current.localLaserTrail).toEqual([]);
  });
});

// Vote privacy (docs/specs/012-collaboration/session-tools.md).
describe('useEditorBroadcast hidden cursors', () => {
  it('retracts the cursor once when a hide-cursors vote opens, and sends nothing while it runs', () => {
    const { hook, deps, sent } = setup();
    hook.rerender({ ...deps, cursorsHidden: true });
    expect(sent).toEqual([{ kind: 'op', op: { kind: 'cursor', tabId: 'tab1', x: null, y: null } }]);
    act(() => hook.result.current.broadcastCursor({ x: 1, y: 1 }));
    expect(sent).toHaveLength(1);
  });
});

// docs/specs/015-api/api.md `cursor`: peers see the cursor where it stopped.
describe('useEditorBroadcast cursor', () => {
  it('sends the last position a throttle window held back once the window ends', () => {
    vi.useFakeTimers();
    let now = 1000;
    vi.spyOn(performance, 'now').mockImplementation(() => now);
    const { hook, sent } = setup({ canvasTool: 'select' });
    act(() => hook.result.current.broadcastCursor({ x: 1, y: 1 }));
    now += 5;
    act(() => hook.result.current.broadcastCursor({ x: 2, y: 2 }));
    now += 5;
    act(() => hook.result.current.broadcastCursor({ x: 9, y: 9 }));
    expect(sent.map((m) => (m.kind === 'op' && m.op.kind === 'cursor' ? m.op.x : null))).toEqual([
      1,
    ]);
    now += 40;
    act(() => {
      vi.runAllTimers();
    });
    expect(sent.map((m) => (m.kind === 'op' && m.op.kind === 'cursor' ? m.op.x : null))).toEqual([
      1, 9,
    ]);
    vi.useRealTimers();
  });

  it('never follows the pointer leaving, or a hide-cursors vote, with a held-back position', () => {
    vi.useFakeTimers();
    let now = 1000;
    vi.spyOn(performance, 'now').mockImplementation(() => now);
    const { hook, sent, deps } = setup({ canvasTool: 'select' });
    act(() => hook.result.current.broadcastCursor({ x: 1, y: 1 }));
    now += 5;
    act(() => hook.result.current.broadcastCursor({ x: 2, y: 2 }));
    act(() => hook.result.current.broadcastCursor(null));
    now += 5;
    act(() => hook.result.current.broadcastCursor({ x: 3, y: 3 }));
    hook.rerender({ ...deps, canvasTool: 'select', cursorsHidden: true });
    act(() => {
      vi.runAllTimers();
    });
    expect(sent.map((m) => (m.kind === 'op' && m.op.kind === 'cursor' ? m.op.x : 'x'))).toEqual([
      1,
      null,
      null,
    ]);
    vi.useRealTimers();
  });
});

// docs/specs/015-api/api.md `cursor`: a page put away takes its cursor off every peer's screen.
describe('useEditorBroadcast page put away', () => {
  it('retracts the cursor once, and a position held back never follows it', () => {
    vi.useFakeTimers();
    let now = 1000;
    vi.spyOn(performance, 'now').mockImplementation(() => now);
    const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible');
    const { hook, sent } = setup();
    act(() => hook.result.current.broadcastCursor({ x: 1, y: 1 }));
    now += 5;
    act(() => hook.result.current.broadcastCursor({ x: 2, y: 2 }));
    visibility.mockReturnValue('hidden');
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    now += 100;
    act(() => {
      vi.runAllTimers();
    });
    vi.useRealTimers();
    const xs = sent.flatMap((m) => (m.kind === 'op' && m.op.kind === 'cursor' ? [m.op.x] : []));
    expect(xs).toEqual([1, null]);
  });
});

// liveworkspace/docs/specs/011-workbench/smooth-zoom.md "Who follows you": a follower lands where we stopped.
describe('useEditorBroadcast viewport', () => {
  it('sends the last view a throttle window held back once the window ends', () => {
    vi.useFakeTimers();
    try {
      let now = 1000;
      vi.spyOn(performance, 'now').mockImplementation(() => now);
      const { hook, sent } = setup({ canvasTool: 'select' });
      const size = { width: 800, height: 600 };
      const zooms = () =>
        sent.flatMap((m) => (m.kind === 'op' && m.op.kind === 'viewport' ? [m.op.zoom] : []));
      act(() => hook.result.current.broadcastViewport({ x: 0, y: 0 }, 1, size));
      now += 16;
      act(() => hook.result.current.broadcastViewport({ x: 0, y: 0 }, 1.2, size));
      now += 16;
      act(() => hook.result.current.broadcastViewport({ x: 0, y: 0 }, 1.5, size));
      expect(zooms()).toEqual([1]);
      now += 100;
      act(() => {
        vi.runAllTimers();
      });
      expect(zooms()).toEqual([1, 1.5]);
      // Nothing more once it has gone out.
      act(() => {
        vi.runAllTimers();
      });
      expect(zooms()).toEqual([1, 1.5]);
    } finally {
      vi.useRealTimers();
    }
  });

  it('drops a held-back view on unmount', () => {
    vi.useFakeTimers();
    try {
      let now = 1000;
      vi.spyOn(performance, 'now').mockImplementation(() => now);
      const { hook, sent } = setup({ canvasTool: 'select' });
      const size = { width: 800, height: 600 };
      act(() => hook.result.current.broadcastViewport({ x: 0, y: 0 }, 1, size));
      now += 16;
      act(() => hook.result.current.broadcastViewport({ x: 0, y: 0 }, 2, size));
      hook.unmount();
      act(() => {
        vi.runAllTimers();
      });
      expect(sent.filter((m) => m.kind === 'op' && m.op.kind === 'viewport')).toHaveLength(1);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('useEditorBroadcast viewport and a hide-cursors vote', () => {
  it('never sends a held-back view once the vote opens', () => {
    vi.useFakeTimers();
    try {
      let now = 1000;
      vi.spyOn(performance, 'now').mockImplementation(() => now);
      const { hook, deps, sent } = setup({ canvasTool: 'select' });
      const size = { width: 800, height: 600 };
      act(() => hook.result.current.broadcastViewport({ x: 0, y: 0 }, 1, size));
      now += 16;
      act(() => hook.result.current.broadcastViewport({ x: 0, y: 0 }, 2, size));
      hook.rerender({ ...deps, canvasTool: 'select', cursorsHidden: true });
      now += 200;
      act(() => {
        vi.runAllTimers();
      });
      expect(sent.filter((m) => m.kind === 'op' && m.op.kind === 'viewport')).toHaveLength(1);
    } finally {
      vi.useRealTimers();
    }
  });
});

// docs/specs/015-api/api.md: what a throttle window held back belongs to the tab it was made on.
describe('useEditorBroadcast tab change inside a throttle window', () => {
  const tabsSent = (sent: RoomOutgoing[]) =>
    sent.flatMap((m) => (m.kind === 'op' && 'tabId' in m.op ? [m.op.tabId] : []));

  it('names the new tab for what was sent from it', () => {
    vi.useFakeTimers();
    try {
      let now = 1000;
      vi.spyOn(performance, 'now').mockImplementation(() => now);
      const cursor = setup();
      const point = (n: number) => cursor.hook.result.current.broadcastCursor({ x: n, y: n });
      act(() => point(1));
      now += 5;
      act(() => point(2));
      cursor.hook.rerender({ ...cursor.deps, activeId: 'tab2' });
      now += 5;
      act(() => point(3));
      now += 200;
      act(() => void vi.runAllTimers());
      expect(tabsSent(cursor.sent)).toEqual(['tab1', 'tab2']);
      const view = setup();
      const look = (n: number) =>
        view.hook.result.current.broadcastViewport({ x: n, y: n }, 1, { width: 800, height: 600 });
      act(() => look(1));
      now += 5;
      act(() => look(2));
      view.hook.rerender({ ...view.deps, activeId: 'tab2' });
      now += 5;
      act(() => look(3));
      now += 200;
      act(() => void vi.runAllTimers());
      expect(tabsSent(view.sent)).toEqual(['tab1', 'tab2']);
    } finally {
      vi.useRealTimers();
    }
  });
});
