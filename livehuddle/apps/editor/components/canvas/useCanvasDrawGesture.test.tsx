// @vitest-environment jsdom

import { act, renderHook } from '@testing-library/react';
import {
  canvasGestureNow,
  resetCanvasGesturesForTests,
} from '@liveworkspace/workbench/lib/canvas-gesture';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSticky, type Element } from '@livehuddle/document';
import type { PendingDraw } from '@/lib/draw-mode';
import type { CanvasProps } from '@/components/canvas/Canvas.types';
import { useCanvasDrawGesture } from './useCanvasDrawGesture';

// The draw-to-size gesture (docs/specs/008-canvas/canvas-and-palette.md): a press starts one, window pointer moves
// drive it, and the release commits it.

const BOX: PendingDraw = { type: 'shape', kind: 'room' };

type Props = {
  pendingDraw: PendingDraw | null;
  viewportZoom: number;
  onCommitDraw: CanvasProps['onCommitDraw'];
};

const pinching = { current: false };

function setup(initial: Partial<Props> = {}, elements: Element[] = []) {
  const wrapper = document.createElement('div');
  wrapper.getBoundingClientRect = () => ({ left: 0, top: 0, width: 1000, height: 1000 }) as DOMRect;
  return renderHook(
    (p: Props) =>
      useCanvasDrawGesture({
        pendingDraw: p.pendingDraw,
        elements,
        wrapperRef: { current: wrapper },
        viewportZoom: p.viewportZoom,
        isPinchingRef: pinching,
        onCommitDraw: p.onCommitDraw,
      }),
    {
      initialProps: {
        pendingDraw: BOX,
        viewportZoom: 1,
        onCommitDraw: vi.fn(),
        ...initial,
      },
    },
  );
}

const press = (result: ReturnType<typeof setup>['result'], x: number, y: number) =>
  act(() => {
    result.current.beginPendingDrawGesture({ clientX: x, clientY: y } as React.PointerEvent);
  });
const pointer = (
  type: 'pointermove' | 'pointerup',
  x = 0,
  y = 0,
  shiftKey = false,
  metaKey = false,
) =>
  act(() => {
    window.dispatchEvent(new MouseEvent(type, { clientX: x, clientY: y, shiftKey, metaKey }));
  });

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('useCanvasDrawGesture box drag', () => {
  it('draws from the press to the pointer and commits on release', () => {
    const { result, rerender } = setup();
    const onCommitDraw = vi.fn();
    rerender({ pendingDraw: BOX, viewportZoom: 1, onCommitDraw });
    press(result, 100, 100);
    pointer('pointermove', 300, 250);
    expect(result.current.drawDrag).toEqual({
      startX: 100,
      startY: 100,
      currentX: 300,
      currentY: 250,
    });
    pointer('pointerup');
    expect(result.current.drawDrag).toBeNull();
    expect(onCommitDraw).toHaveBeenCalledWith(BOX, 100, 100, 300, 250, false);
  });

  it('reads the zoom as it is now when the view zooms mid-drag', () => {
    const { result, rerender } = setup();
    const props = { pendingDraw: BOX, onCommitDraw: vi.fn() };
    press(result, 100, 100);
    rerender({ ...props, viewportZoom: 2 });
    pointer('pointermove', 600, 500);
    expect(result.current.drawDrag).toMatchObject({ currentX: 300, currentY: 250 });
  });

  it('commits through the newest commit handler', () => {
    const first = vi.fn();
    const second = vi.fn();
    const { result, rerender } = setup({ onCommitDraw: first });
    press(result, 100, 100);
    rerender({
      pendingDraw: BOX,
      viewportZoom: 1,
      onCommitDraw: second,
    });
    pointer('pointermove', 300, 250);
    pointer('pointerup');
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledWith(BOX, 100, 100, 300, 250, false);
  });
});

// Shift keeps the aspect ratio everywhere (docs/specs/008-canvas/canvas-and-palette.md "Resize"):
// a box drawn to size with Shift is square, snapped on its leading axis.
describe('useCanvasDrawGesture with Shift', () => {
  const wall = { ...createSticky(300, 600), width: 80, height: 80 } as Element;

  it('draws a square box', () => {
    const { result } = setup();
    press(result, 100, 100);
    pointer('pointermove', 297, 180, true);
    expect(result.current.drawDrag).toMatchObject({ currentX: 297, currentY: 297 });
  });

  it('still snaps, on the leading axis, and stays square', () => {
    const { result } = setup({}, [wall]);
    press(result, 100, 100);
    pointer('pointermove', 297, 180, true);
    expect(result.current.drawDrag).toMatchObject({ currentX: 300, currentY: 300 });
  });

  it('stays square drawn up and to the left', () => {
    const { result } = setup({}, [wall]);
    press(result, 500, 500);
    // Leading on y, the square's left edge lands 3px from the wall's: the
    // trailing axis must not snap on its own.
    pointer('pointermove', 420, 303, true);
    const d = result.current.drawDrag!;
    expect(Math.abs(d.currentX - d.startX)).toBeCloseTo(Math.abs(d.currentY - d.startY));
  });

  it('takes Shift pressed or released mid-drag on the next move', () => {
    const { result } = setup();
    press(result, 100, 100);
    pointer('pointermove', 300, 150, false);
    expect(result.current.drawDrag).toMatchObject({ currentX: 300, currentY: 150 });
    pointer('pointermove', 300, 150, true);
    expect(result.current.drawDrag).toMatchObject({ currentX: 300, currentY: 300 });
    pointer('pointermove', 300, 150, false);
    expect(result.current.drawDrag).toMatchObject({ currentX: 300, currentY: 150 });
  });
});

// docs/specs/009-elements/office.md "Rooms line up": an armed Room lands centred on the press, snapped as a whole room
// by the commit (where its preview stood), so the press itself is not snapped as a corner; Cmd / Ctrl at the release
// places it freely (docs/specs/008-canvas/snap-override.md).
describe('useCanvasDrawGesture placing a Room', () => {
  const near = { ...createSticky(103, 600), width: 80, height: 80 } as Element;

  it('keeps the press as it is for a Room, while a drawn shape still latches its first corner', () => {
    const onCommitDraw = vi.fn();
    const { result } = setup({ onCommitDraw }, [near]);
    press(result, 100, 100);
    pointer('pointerup', 100, 100);
    expect(onCommitDraw).toHaveBeenCalledWith(BOX, 100, 100, 100, 100, false);
    const rect: PendingDraw = { type: 'shape', kind: 'stage' };
    const drawn = setup({ pendingDraw: rect }, [near]);
    press(drawn.result, 100, 100);
    expect(drawn.result.current.drawDrag).toMatchObject({ startX: 103 });
  });

  it('tells the commit Cmd / Ctrl was held at the release', () => {
    const onCommitDraw = vi.fn();
    const { result } = setup({ onCommitDraw });
    press(result, 100, 100);
    pointer('pointerup', 100, 100, false, true);
    expect(onCommitDraw).toHaveBeenCalledWith(BOX, 100, 100, 100, 100, true);
  });
});

describe('useCanvasDrawGesture hover snap', () => {
  it('shows no start-snap dot while a drag is in flight', () => {
    const { result } = setup();
    press(result, 100, 100);
    expect(result.current.drawHover).toBeNull();
  });
});

// docs/specs/008-canvas/canvas-performance.md: drawing is a stroke gesture, press to release.
describe('useCanvasDrawGesture gesture', () => {
  afterEach(() => resetCanvasGesturesForTests());

  it('opens a stroke while a box is drawn', () => {
    const { result } = setup();
    press(result, 100, 100);
    expect(canvasGestureNow()).toBe('stroke');
    pointer('pointermove', 300, 250);
    pointer('pointerup');
    expect(canvasGestureNow()).toBe('idle');
  });
});

// docs/specs/008-canvas/canvas-and-palette.md, on a touch screen: only the finger that began a draw sizes it, and a
// pinch or a touch the system takes back draws nothing.
describe('useCanvasDrawGesture with a second finger, a pinch or a cancelled touch', () => {
  const start = (pointerId = 1) => {
    const onCommitDraw = vi.fn();
    const { result, rerender } = setup({ onCommitDraw });
    const down = (id: number, at: number) =>
      act(() => {
        result.current.beginPendingDrawGesture({
          clientX: at,
          clientY: at,
          pointerId: id,
        } as React.PointerEvent);
      });
    down(pointerId, 100);
    return { result, rerender, onCommitDraw, down };
  };
  const finger = (type: string, pointerId: number, at: number) =>
    act(() => {
      window.dispatchEvent(new PointerEvent(type, { pointerId, clientX: at, clientY: at }));
    });
  afterEach(() => {
    pinching.current = false;
  });

  it('follows the finger that began it, and only its lift draws', () => {
    const { result, onCommitDraw, down } = start();
    finger('pointermove', 1, 300);
    down(2, 700);
    finger('pointermove', 2, 800);
    finger('pointerup', 2, 800);
    expect(onCommitDraw).not.toHaveBeenCalled();
    expect(result.current.drawDrag).toMatchObject({ startX: 100, currentX: 300 });
    finger('pointerup', 1, 300);
    expect(onCommitDraw).toHaveBeenCalledTimes(1);
  });

  it('draws nothing once a pinch took over', () => {
    const { result, onCommitDraw } = start();
    finger('pointermove', 1, 300);
    pinching.current = true;
    finger('pointermove', 2, 500);
    pinching.current = false;
    finger('pointerup', 1, 300);
    expect(onCommitDraw).not.toHaveBeenCalled();
    expect(result.current.drawDrag).toBeNull();
  });

  it('draws nothing when the touch is taken back, and stops following', () => {
    const { result, onCommitDraw } = start();
    finger('pointermove', 1, 300);
    finger('pointercancel', 1, 300);
    expect(result.current.drawDrag).toBeNull();
    finger('pointermove', 1, 500);
    finger('pointerup', 1, 500);
    expect(onCommitDraw).not.toHaveBeenCalled();
  });

  it('starts afresh when the tool is armed again after Escape mid-draw', () => {
    const { result, rerender, onCommitDraw } = start();
    finger('pointermove', 1, 300);
    const rest = { viewportZoom: 1, onCommitDraw };
    rerender({ ...rest, pendingDraw: null });
    finger('pointerup', 1, 300);
    rerender({ ...rest, pendingDraw: BOX });
    expect(result.current.drawDrag).toBeNull();
    finger('pointermove', 1, 600);
    finger('pointerup', 1, 600);
    expect(onCommitDraw).not.toHaveBeenCalled();
  });
});
