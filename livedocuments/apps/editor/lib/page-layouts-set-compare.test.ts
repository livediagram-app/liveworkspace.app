import { describe, expect, it } from 'vitest';
import type { Element, ShapeElement } from '@livedocuments/document';
import { PAGE_LAYOUTS } from '@livedocuments/templates';

// docs/specs/007-editor/pages-mode.md "Layouts": the Compare set's Design layouts (its Detail ones moved to the Detail set, Work Tracker 1748).
const IDS = ['effort-impact', 'spectrum', 'venn'] as const;

// Content boxes shaped like A4 portrait, A4 landscape, a square and a story.
const TALL = { x: 0, y: 0, width: 683, height: 1012 };
const WIDE = { x: 0, y: 0, width: 1012, height: 683 };
const SQUARE = { x: 0, y: 0, width: 928, height: 928 };
const STORY = { x: 0, y: 0, width: 928, height: 1768 };

const build = (id: string, box: typeof TALL) => PAGE_LAYOUTS.find((l) => l.id === id)!.build(box);
const shapes = (els: Element[], kind: string) =>
  els.filter((e): e is ShapeElement => e.type === 'shape' && e.shape === kind);
type Box = { x: number; y: number; width: number; height: number };
const labelled = (els: Element[], label: string) =>
  els.find((e) => 'label' in e && e.label === label) as Box | undefined;

describe('the Compare set', () => {
  it('files every layout once, each under the category of its job', () => {
    // Work Tracker 1728: the eleven categories file each by its job.
    expect(IDS.map((id) => [id, PAGE_LAYOUTS.find((l) => l.id === id)!.category])).toEqual([
      ['effort-impact', 'design'],
      ['spectrum', 'design'],
      ['venn', 'design'],
    ]);
    for (const id of IDS) expect(PAGE_LAYOUTS.filter((l) => l.id === id)).toHaveLength(1);
  });

  it('Effort vs Impact: every idea sits inside its quadrant, clear of the quadrant names', () => {
    for (const box of [TALL, WIDE, SQUARE, STORY]) {
      const els = build('effort-impact', box);
      const quads = shapes(els, 'square').filter((s) => s.borderRadius === 'md');
      expect(quads).toHaveLength(4);
      const names = ['Quick wins', 'Big bets', 'Fill-ins', 'Money pits'].map((n) =>
        labelled(els, n)!,
      );
      // The plotted ideas are Step numbers inside the grid; the key repeats the numbers beside it.
      const steps = shapes(els, 'step');
      expect(steps).toHaveLength(14);
      const inside = (d: (typeof steps)[number]) =>
        quads.some(
          (s) =>
            d.x >= s.x &&
            d.x + d.width <= s.x + s.width &&
            d.y >= s.y &&
            d.y + d.height <= s.y + s.height,
        );
      const discs = steps.filter(inside);
      expect(discs).toHaveLength(7);
      for (const d of discs) {
        for (const n of names) {
          const apart =
            d.x + d.width <= n.x ||
            d.x >= n.x + n.width ||
            d.y + d.height <= n.y ||
            d.y >= n.y + n.height;
          expect(apart).toBe(true);
        }
      }
    }
  });

  it('Spectrum: five discs on one rail, the trade-offs only where a tall page has room', () => {
    for (const box of [TALL, WIDE, SQUARE]) {
      const els = build('spectrum', box);
      const discs = shapes(els, 'circle');
      expect(discs).toHaveLength(5);
      expect(new Set(discs.map((d) => d.y)).size).toBe(1);
      expect(labelled(els, 'Our pick')).toBeDefined();
    }
    expect(labelled(build('spectrum', TALL), 'SET-UP TIME')).toBeDefined();
    expect(labelled(build('spectrum', WIDE), 'SET-UP TIME')).toBeUndefined();
  });

  it('Venn: two circles side by side on a wide page, one over the other on a tall one', () => {
    const circles = (box: typeof TALL) => shapes(build('venn', box), 'circle');
    const [a, b] = circles(WIDE);
    expect(a!.y).toBe(b!.y);
    expect(b!.x).toBeLessThan(a!.x + a!.width);
    const [c, d] = circles(TALL);
    expect(c!.x).toBe(d!.x);
    expect(d!.y).toBeLessThan(c!.y + c!.height);
  });
});
