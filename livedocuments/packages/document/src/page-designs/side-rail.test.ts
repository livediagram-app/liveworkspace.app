// Side Rail (draw-frames.ts) keeps its rail, its line and its markers inside the page's margin, where every layout's
// content starts, at every scale and on either side: a slide's heading, bullets and icons never sit on the markers
// (the Strategy look Describe a Deck picks for a quarterly review; Work Tracker 1647's browser check, slides 3, 6, 8).
import { describe, expect, it } from 'vitest';
import { pageMargin } from '../page-layout';
import { pageDimensions } from '../page-sizes';
import type { Page } from '../page';
import { seeded, type DrawCtx } from '@liveworkspace/page-designs/draw-kit';
import { DESIGN_DRAWERS } from '@liveworkspace/page-designs/drawers';
import { sideRailGeometry } from '@liveworkspace/page-designs/draw-frames';

const PAGES: Pick<Page, 'orientation' | 'size'>[] = [
  { orientation: 'landscape', size: 'slide' },
  { orientation: 'landscape', size: 'slide-classic' },
  { orientation: 'portrait', size: 'a4' },
];

const ctx = (page: Pick<Page, 'orientation' | 'size'>, scale: number, variant: string): DrawCtx => {
  const { width, height } = pageDimensions(page);
  return {
    w: width,
    h: height,
    p: { a: '#111111', b: '#222222', c: '#333333', ink: '#000000', base: '#ffffff' },
    t: { variant, scale, intensity: 0.9, calm: 0, seed: 1 },
    rnd: seeded(1),
    uid: 'r',
    ox: 0,
    span: width,
    font: 'sans-serif',
  } as unknown as DrawCtx;
};

// How far in from its own side each mark reaches: a rect's far edge, the line, a circle's far edge.
function reach(svg: string, w: number, right: boolean): number {
  const xs: number[] = [];
  for (const m of svg.matchAll(/<rect x="([\d.]+)" (?:y="[\d.]+" )?width="([\d.]+)"/g))
    xs.push(right ? w - Number(m[1]) : Number(m[1]) + Number(m[2]));
  for (const m of svg.matchAll(/<path d="M([\d.]+) /g))
    xs.push(right ? w - Number(m[1]) : Number(m[1]));
  for (const m of svg.matchAll(/<circle cx="([\d.]+)" cy="[\d.-]+" r="([\d.]+)"/g))
    xs.push(right ? w - Number(m[1]) + Number(m[2]) : Number(m[1]) + Number(m[2]));
  return Math.max(...xs);
}

describe('Side Rail', () => {
  it('stays inside the page’s margin at every scale, on either side', () => {
    for (const page of PAGES) {
      const margin = pageMargin(page);
      for (const scale of [0.5, 1, 1.5, 2]) {
        for (const variant of ['left', 'right']) {
          const c = ctx(page, scale, variant);
          const svg = DESIGN_DRAWERS['side-rail'](c)
            .map((l) => l.svg)
            .join('');
          const far = reach(svg, c.w, variant === 'right');
          expect(far, `${page.size} ${scale} ${variant}`).toBeGreaterThan(0);
          expect(far, `${page.size} ${scale} ${variant}`).toBeLessThan(margin);
        }
      }
    }
  });

  it('keeps its shape at the default scale: a rail, a line clear of it, a larger first marker', () => {
    const g = sideRailGeometry(ctx(PAGES[0]!, 1, 'left'));
    expect(g.lineX).toBeGreaterThan(g.railW + g.lead);
    expect(g.lead).toBeGreaterThan(g.mark);
    expect(g.lineX + g.lead).toBeLessThan(g.margin);
  });
});
