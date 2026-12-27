// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useMovablePanelDrag } from './useMovablePanelDrag';

// A panel dragged by its header (docs/specs/007-editor/panel-docking.md): a cancelled pointer never leaves it lifted.
function setup() {
  const node = document.createElement('div');
  const onDockDragEnd = vi.fn();
  const { result } = renderHook(() =>
    useMovablePanelDrag({
      ref: { current: node },
      position: null,
      onMoveTo: vi.fn(),
      collapsible: false,
      collapsed: false,
      setCollapsed: vi.fn(),
      scale: 1,
      getDockBounds: () => ({ left: 0, top: 0, width: 800, height: 600 }) as DOMRect,
      onDockDragEnd,
    }),
  );
  act(() =>
    result.current.beginDrag({
      clientX: 0,
      clientY: 0,
      pointerId: 1,
      pointerType: 'mouse',
      stopPropagation: () => {},
    } as unknown as React.PointerEvent),
  );
  const pointer = (type: string, pointerId: number, at: number) =>
    act(() => {
      window.dispatchEvent(new PointerEvent(type, { pointerId, clientX: at, clientY: at }));
    });
  return { result, onDockDragEnd, pointer };
}

describe('useMovablePanelDrag', () => {
  it.each(['pointerup', 'pointercancel'])('lands once on its own %s', (end) => {
    const { result, onDockDragEnd, pointer } = setup();
    pointer('pointermove', 1, 60);
    expect(result.current.dockLifted).toBe(true);
    pointer(end, 2, 60);
    expect(result.current.dockLifted).toBe(true);
    pointer(end, 1, 60);
    expect(result.current.dockLifted).toBe(false);
    pointer('pointermove', 1, 200);
    expect(result.current.dockLifted).toBe(false);
    expect(onDockDragEnd).toHaveBeenCalledTimes(1);
  });
});
