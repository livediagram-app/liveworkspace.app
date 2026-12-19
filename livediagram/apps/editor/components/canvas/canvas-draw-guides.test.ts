import { describe, expect, it } from 'vitest';
import { createShape, type Element } from '@livediagram/document';
import type { PendingDraw } from '@/lib/draw-mode';
import type { ArrowElement } from '@livediagram/document';
import { computeDrawGuides, drawnArrowNow } from './canvas-draw-guides';

// A box the stroke below lines up with, so a guide would show for a pencil.
const box = { ...createShape('square', 100, 100), width: 100, height: 100 } as Element;
const stroke = [
  { x: 100, y: 300 },
  { x: 200, y: 320 },
];
const guides = (pendingDraw: PendingDraw, hover: { x: number; y: number } | null = null) =>
  computeDrawGuides({
    drawDrag: null,
    pendingDraw,
    elements: [box],
    drawHover: hover,
    penPoints: hover ? null : stroke,
    snapGuides: [],
    snapTargets: [],
  }).alignGuides;

describe('computeDrawGuides for pens', () => {
  it('guides a pencil stroke on a diagram', () => {
    expect(guides({ type: 'freehand' }).length).toBeGreaterThan(0);
  });

  it('draws no guides for a whiteboard pen (docs/specs/023-draw-mode/draw-mode.md "No guides for pens")', () => {
    const pen: PendingDraw = {
      type: 'freehand',
      variant: 'whiteboard',
      colour: null,
      width: 1.5,
      recognise: false,
    };
    expect(guides(pen)).toEqual([]);
    expect(guides(pen, { x: 100, y: 250 })).toEqual([]);
  });
});

// docs/specs/008-canvas/canvas-and-palette.md "Drop zones while drawing" (Work Tracker 1983).
describe('computeDrawGuides for a drawn arrow', () => {
  const source = {
    ...createShape('square', 400, 100),
    id: 'src',
    width: 100,
    height: 100,
  } as Element;
  const target: Element = { ...box, id: 'target' };
  const elements = [target, source];
  const drag = { startX: 450, startY: 150, currentX: 150, currentY: 150 };
  const landed = (to: ArrowElement['to']): ArrowElement => ({
    id: 'drawn-arrow-preview',
    type: 'arrow',
    from: { kind: 'pinned', elementId: 'src', anchor: 'w' },
    to,
  });
  const zones = (
    drawnArrow: ArrowElement | null,
    over: Partial<Parameters<typeof computeDrawGuides>[0]> = {},
  ) =>
    computeDrawGuides({
      drawDrag: drag,
      pendingDraw: { type: 'arrow', ends: 'to' },
      elements,
      drawHover: null,
      penPoints: null,
      snapGuides: [],
      snapTargets: [],
      whiteboard: false,
      drawnArrow,
      ...over,
    });

  it('outlines both shapes and fills the point the end takes over a shape', () => {
    const { dropHighlights, allSnapTargets } = zones(
      landed({ kind: 'pinned', elementId: 'target', anchor: 'e' }),
    );
    expect(dropHighlights.map((h) => h.x)).toEqual([400, 100]);
    expect(allSnapTargets.filter((t) => t.active)).toHaveLength(1);
  });

  it('shows the nearby points but outlines only the source while the end is free', () => {
    const { dropHighlights, allSnapTargets } = zones(landed({ kind: 'free', x: 150, y: 150 }));
    expect(dropHighlights.map((h) => h.x)).toEqual([400]);
    expect(allSnapTargets.length).toBeGreaterThan(0);
    expect(allSnapTargets.some((t) => t.active)).toBe(false);
  });

  it('outlines the armed click-to-connect source before the press', () => {
    const { dropHighlights } = zones(null, {
      drawDrag: null,
      pendingDraw: { type: 'arrow', connectFrom: 'src' },
    });
    expect(dropHighlights).toEqual([{ x: 400, y: 100, width: 100, height: 100, rotation: 0 }]);
  });

  it('shows no zones for a whiteboard line, which attaches to no shape', () => {
    const { dropHighlights, allSnapTargets } = zones(
      landed({ kind: 'pinned', elementId: 'target', anchor: 'e' }),
      { whiteboard: true },
    );
    expect(dropHighlights).toEqual([]);
    expect(allSnapTargets).toEqual([]);
  });

  it('builds the drawn arrow only while an arrow is drawn', () => {
    const preview = () => landed({ kind: 'free', x: 1, y: 2 });
    expect(drawnArrowNow(drag, { type: 'arrow' }, preview)?.to).toEqual({
      kind: 'free',
      x: 1,
      y: 2,
    });
    expect(drawnArrowNow(null, { type: 'arrow' }, preview)).toBeNull();
    expect(drawnArrowNow(drag, { type: 'text' }, preview)).toBeNull();
    expect(drawnArrowNow(drag, { type: 'arrow' }, undefined)).toBeNull();
  });
});
