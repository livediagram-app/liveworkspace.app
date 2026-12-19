import { describe, expect, it } from 'vitest';
import type { ArrowElement, Element } from '@livedesign/design';
import { computeDrawGuides, drawnArrowNow } from './canvas-draw-guides';

// docs/specs/008-canvas/canvas-and-palette.md "Drop zones while drawing" (Work Tracker 1983).
const box = (id: string, x: number) =>
  ({ id, type: 'shape', shape: 'square', x, y: 100, width: 100, height: 100 }) as Element;
const elements = [box('target', 100), box('src', 400)];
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
    drawnArrow,
    ...over,
  });

describe('computeDrawGuides for a drawn arrow', () => {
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
    expect(allSnapTargets.some((t) => t.active)).toBe(false);
    expect(allSnapTargets.length).toBeGreaterThan(0);
  });

  it('outlines the armed click-to-connect source before the press', () => {
    const { dropHighlights } = zones(null, {
      drawDrag: null,
      pendingDraw: { type: 'arrow', connectFrom: 'src' },
    });
    expect(dropHighlights).toEqual([{ x: 400, y: 100, width: 100, height: 100, rotation: 0 }]);
  });

  it('shows no zones for another tool, or before the arrow is built', () => {
    expect(zones(null).dropHighlights).toEqual([]);
    expect(zones(null, { pendingDraw: { type: 'text' } }).dropHighlights).toEqual([]);
  });

  it('builds the drawn arrow only while an arrow is drawn', () => {
    const preview = () => landed({ kind: 'free', x: 1, y: 2 });
    expect(drawnArrowNow(drag, { type: 'arrow' }, preview)?.to).toEqual({
      kind: 'free',
      x: 1,
      y: 2,
    });
    expect(drawnArrowNow(null, { type: 'arrow' }, preview)).toBeNull();
    expect(drawnArrowNow(drag, { type: 'arrow' }, undefined)).toBeNull();
  });
});
