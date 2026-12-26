// @vitest-environment jsdom

import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createShape, type Element } from '@livehuddle/document';
import type { PendingDraw } from '@/lib/draw-mode';
import type { CanvasProps } from '@/components/canvas/Canvas.types';
import { setReal3DPicker, setReal3DProjector } from '@/lib/real-3d/real-3d-pick';
import { useCanvasWallLineGesture } from './useCanvasWallLineGesture';

// The Wall tool (docs/specs/009-elements/room-builder.md "The Wall tool"): the first press must land on a wall, the
// wall runs square to it, a second press or a drag's release ends it, Escape clears the start and stays armed.

const WALL = { type: 'wall-line' } as PendingDraw;

// A 400 x 300 room at the origin: its front wall's centre line at y = 295.
const ROOM: Element = {
  ...createShape('room', 0, 0),
  width: 400,
  height: 300,
  roomDoor: 'none',
};

type Props = { pendingDraw: PendingDraw | null };

function setup(onCommitWallLine: NonNullable<CanvasProps['onCommitWallLine']> = vi.fn()) {
  const wrapper = document.createElement('div');
  wrapper.getBoundingClientRect = () => ({ left: 0, top: 0, width: 1000, height: 1000 }) as DOMRect;
  const initialProps: Props = { pendingDraw: WALL };
  const hook = renderHook(
    (p: Props) =>
      useCanvasWallLineGesture({
        pendingDraw: p.pendingDraw,
        elements: [ROOM],
        wrapperRef: { current: wrapper },
        viewportZoom: 1,
        onCommitWallLine,
      }),
    { initialProps },
  );
  return { ...hook, onCommitWallLine };
}

const press = (
  result: ReturnType<typeof setup>['result'],
  x: number,
  y: number,
  mods: { metaKey?: boolean; ctrlKey?: boolean } = {},
) => {
  let claimed = false;
  act(() => {
    claimed = result.current.beginWallLinePoint({
      clientX: x,
      clientY: y,
      ...mods,
    } as React.PointerEvent);
  });
  return claimed;
};
const release = (x: number, y: number) =>
  act(() => {
    window.dispatchEvent(new PointerEvent('pointerup', { clientX: x, clientY: y }));
  });
const key = (k: string) =>
  act(() => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key: k }));
  });

afterEach(() => {
  setReal3DProjector(null);
  setReal3DPicker(null);
});

describe('useCanvasWallLineGesture', () => {
  it('starts only on a wall: a press on the floor is claimed and does nothing', () => {
    const { result, onCommitWallLine } = setup();
    expect(press(result, 200, 150)).toBe(true);
    expect(result.current.wallLineVertices).toEqual([]);
    expect(onCommitWallLine).not.toHaveBeenCalled();
  });

  it('starts flush on the wall pressed and ends square to it with a second click', () => {
    const { result, onCommitWallLine } = setup();
    press(result, 200, 290);
    release(200, 290);
    expect(result.current.wallLineVertices).toEqual([{ x: 200, y: 295 }]);
    press(result, 212, 120);
    expect(onCommitWallLine).toHaveBeenCalledWith({ x: 200, y: 295 }, { x: 200, y: 120 });
    expect(result.current.wallLineVertices).toEqual([]);
  });

  it('ends where a drag from the start is released', () => {
    const { result, onCommitWallLine } = setup();
    press(result, 200, 295);
    release(203, 140);
    expect(onCommitWallLine).toHaveBeenCalledWith({ x: 200, y: 295 }, { x: 200, y: 140 });
  });

  it('runs freely with Cmd or Ctrl', () => {
    const { result, onCommitWallLine } = setup();
    press(result, 200, 295);
    release(200, 295);
    press(result, 230, 140, { metaKey: true });
    expect(onCommitWallLine).toHaveBeenCalledWith({ x: 200, y: 295 }, { x: 230, y: 140 });
  });

  it('clears its start on Escape and stays armed', () => {
    const { result, onCommitWallLine } = setup();
    press(result, 200, 295);
    release(200, 295);
    key('Escape');
    expect(result.current.wallLineVertices).toEqual([]);
    // Still armed: the next press on a wall starts again.
    press(result, 200, 295);
    expect(result.current.wallLineVertices).toHaveLength(1);
    expect(onCommitWallLine).not.toHaveBeenCalled();
  });

  it('claims nothing and clears when disarmed', () => {
    const { result, rerender } = setup();
    press(result, 200, 295);
    rerender({ pendingDraw: null });
    expect(result.current.wallLineVertices).toEqual([]);
    expect(press(result, 200, 295)).toBe(false);
  });

  it('starts on a wall as Real 3D draws it, by the press on its standing face', () => {
    // A camera looking straight down, the floor at the screen's scale, a wall's face rising up the screen.
    setReal3DPicker(() => null);
    setReal3DProjector((x, y, z) => ({ x, y: y - z }));
    const { result } = setup();
    // 60 px up the front wall's face, over the floor at y 235.
    press(result, 120, 235);
    expect(result.current.wallLineVertices[0]?.y).toBe(295);
    expect(result.current.wallLineVertices[0]?.x).toBeCloseTo(120, 1);
  });
});

describe('the Wall tool on a touch screen', () => {
  it('ends no wall on a second finger or a touch taken back', () => {
    const { result, onCommitWallLine } = setup();
    press(result, 200, 295);
    const touch = (type: string, isPrimary: boolean) =>
      act(() => {
        window.dispatchEvent(
          new PointerEvent(type, { pointerType: 'touch', isPrimary, clientX: 200, clientY: 120 }),
        );
      });
    touch('pointerup', false);
    touch('pointercancel', true);
    touch('pointerup', true);
    expect(onCommitWallLine).not.toHaveBeenCalled();
    expect(result.current.wallLineVertices).toHaveLength(1);
  });
});

describe('a finger with the Wall tool', () => {
  const touch = (result: ReturnType<typeof setup>['result'], type: string, id: number, y: number) =>
    act(() => {
      const init = {
        pointerType: 'touch',
        pointerId: id,
        isPrimary: id === 1,
        clientX: 200,
        clientY: y,
      };
      window.dispatchEvent(new PointerEvent(type, init));
      if (type === 'pointerdown') result.current.beginWallLinePoint(init as React.PointerEvent);
    });

  it('starts a wall as it lifts, and a pinch starts none, nor leaves one it began', () => {
    const { result } = setup();
    touch(result, 'pointerdown', 1, 295);
    touch(result, 'pointerdown', 2, 100);
    touch(result, 'pointerup', 2, 100);
    touch(result, 'pointerup', 1, 295);
    expect(result.current.wallLineVertices).toHaveLength(0);
    touch(result, 'pointerdown', 1, 295);
    touch(result, 'pointermove', 1, 280);
    expect(result.current.wallLineVertices).toHaveLength(1);
    touch(result, 'pointerdown', 2, 100);
    expect(result.current.wallLineVertices).toHaveLength(0);
    touch(result, 'pointerup', 1, 200);
    touch(result, 'pointerdown', 1, 295);
    touch(result, 'pointerup', 1, 295);
    expect(result.current.wallLineVertices).toHaveLength(1);
  });

  it('draws a wall by a press, a drag and a release', () => {
    const { result, onCommitWallLine } = setup();
    touch(result, 'pointerdown', 1, 295);
    touch(result, 'pointermove', 1, 250);
    touch(result, 'pointerup', 1, 150);
    expect(onCommitWallLine).toHaveBeenCalledTimes(1);
  });
});
