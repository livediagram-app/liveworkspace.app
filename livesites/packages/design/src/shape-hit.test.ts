import { describe, expect, it } from 'vitest';
import type { Element, ShapeElement } from './index';
import { hasVisibleFill, pickedByOutline, shapeHitOutline } from './shape-hit';
import type { ShapeKind } from './shape-kind';

const shape = (kind: ShapeKind, over: Partial<ShapeElement> = {}): ShapeElement => ({
  id: kind,
  type: 'shape',
  shape: kind,
  x: 0,
  y: 0,
  width: 100,
  height: 100,
  fillColor: 'transparent',
  ...over,
});

// A brush of radius `r` pressed at one point.

describe('pickedByOutline', () => {
  it.each<ShapeKind>([
    'square',
    'circle',
    'stadium',
    'browser',
    'page',
    'diamond',
    'cylinder',
    'triangle',
    'star',
    'cloud',
    'speech-bubble',
    'frame',
    'laptop',
  ])('picks a %s by its drawn outline', (kind) => {
    expect(pickedByOutline(shape(kind))).toBe(true);
  });

  it.each<ShapeKind>(['icon', 'pie-chart', 'callout'])(
    'keeps the box of a %s, which paints its own face',
    (kind) => {
      expect(pickedByOutline(shape(kind))).toBe(false);
    },
  );

  it('keeps the box of a note and a text box', () => {
    const note = { id: 'n', type: 'sticky', x: 0, y: 0, width: 100, height: 100 } as Element;
    const text = { id: 't', type: 'text', x: 0, y: 0, width: 100, height: 40 } as Element;
    expect(pickedByOutline(note)).toBe(false);
    expect(pickedByOutline(text)).toBe(false);
  });
});

describe('hasVisibleFill', () => {
  it('reads a transparent fill as none and a theme default as visible', () => {
    expect(hasVisibleFill(shape('square'))).toBe(false);
    expect(hasVisibleFill(shape('square', { fillColor: 'none' }))).toBe(false);
    expect(hasVisibleFill(shape('square', { fillColor: '#fde68a' }))).toBe(true);
    expect(hasVisibleFill(shape('square', { fillColor: undefined }))).toBe(true);
  });

  it('reads a frame with no fill of its own as see-through', () => {
    expect(hasVisibleFill(shape('frame', { fillColor: undefined }))).toBe(false);
  });
});

describe('shapeHitOutline', () => {
  it('carries the border half width and one closed ring for a square', () => {
    const outline = shapeHitOutline(shape('square'));
    expect(outline.halfWidth).toBe(1);
    expect(outline.lines).toHaveLength(1);
    expect(outline.lines[0]!.closed).toBe(true);
    expect(outline.fills).toHaveLength(0);
  });

  it('adds the fill regions when the fill is visible', () => {
    expect(shapeHitOutline(shape('cylinder', { fillColor: '#fff' })).fills).toHaveLength(2);
  });

  it('draws every stroked part, the laptop keys included', () => {
    expect(shapeHitOutline(shape('laptop', { width: 160 })).lines.length).toBeGreaterThan(40);
  });
});
