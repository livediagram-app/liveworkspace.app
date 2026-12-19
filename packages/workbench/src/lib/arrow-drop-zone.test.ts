import { describe, expect, it } from 'vitest';
import type { ArrowElement, Element, ShapeElement } from '@liveworkspace/element-model/element';
import { arrowDropZone, attachHighlight, shapeHighlight } from './arrow-drop-zone';

// livediagram docs/specs/008-canvas/canvas-and-palette.md "Drop zones while drawing".

const box = (
  id: string,
  x: number,
  y: number,
  extra: Partial<ShapeElement> = {},
): ShapeElement => ({
  id,
  type: 'shape',
  shape: 'square',
  x,
  y,
  width: 100,
  height: 100,
  textSize: 'md',
  ...extra,
});
const a = box('a', 0, 0);
const b = box('b', 300, 0, { rotation: 30 });
const line: ArrowElement = {
  id: 'line',
  type: 'arrow',
  from: { kind: 'free', x: 0, y: 400 },
  to: { kind: 'free', x: 400, y: 400 },
};
const board: Element[] = [a, b, line];

describe('arrowDropZone', () => {
  it('outlines the shape the end attaches to and fills the point it takes', () => {
    const zone = arrowDropZone(
      { x: 350, y: 50 },
      { kind: 'pinned', elementId: 'b', anchor: 'w' },
      board,
    );
    expect(zone.highlight).toEqual({ x: 300, y: 0, width: 100, height: 100, rotation: 30 });
    expect(zone.targets.length).toBeGreaterThan(4);
    expect(zone.targets.filter((t) => t.active)).toHaveLength(1);
  });

  it('shows a nearby shape’s points, none filled, while the end is still free', () => {
    const zone = arrowDropZone({ x: 420, y: 50 }, { kind: 'free', x: 420, y: 50 }, board);
    expect(zone.highlight).toBeNull();
    expect(zone.targets.length).toBeGreaterThan(0);
    expect(zone.targets.some((t) => t.active)).toBe(false);
  });

  it('shows nothing on empty canvas, far from every shape', () => {
    const zone = arrowDropZone({ x: 900, y: 900 }, { kind: 'free', x: 900, y: 900 }, board);
    expect(zone).toEqual({ targets: [], highlight: null });
  });

  it('offers no points back on the shape the arrow leaves', () => {
    const near = { x: 50, y: 50 };
    expect(arrowDropZone(near, { kind: 'free', ...near }, board).targets.length).toBeGreaterThan(0);
    expect(arrowDropZone(near, { kind: 'free', ...near }, board, 'a').targets).toEqual([]);
  });

  it('is empty with no end', () => {
    expect(arrowDropZone({ x: 50, y: 50 }, null, board)).toEqual({ targets: [], highlight: null });
  });
});

describe('attachHighlight / shapeHighlight', () => {
  it('outlines only a pinned end, and only a box', () => {
    expect(attachHighlight({ kind: 'pinned', elementId: 'a', anchor: 'n' }, board)).toEqual({
      x: 0,
      y: 0,
      width: 100,
      height: 100,
      rotation: 0,
    });
    expect(attachHighlight({ kind: 'on-arrow', arrowId: 'line', t: 0.5 }, board)).toBeNull();
    expect(attachHighlight(null, board)).toBeNull();
    expect(shapeHighlight('line', board)).toBeNull();
    expect(shapeHighlight('gone', board)).toBeNull();
    expect(shapeHighlight(null, board)).toBeNull();
  });
});
