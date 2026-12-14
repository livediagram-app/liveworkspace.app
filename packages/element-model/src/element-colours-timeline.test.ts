import { describe, expect, it } from 'vitest';
import { contrastRatio } from './colour-math';
import { DARK_INK, defaultStrokeColor } from './element-colours';
import type { BoxedElement } from './element';

// A Timeline on a dark page (docs/specs/009-elements/concept-graphics.md "A Timeline on a dark page").
const shape = (kind: string) =>
  ({
    id: 's',
    type: 'shape',
    shape: kind,
    x: 0,
    y: 0,
    width: 720,
    height: 240,
  }) as unknown as BoxedElement;
// The default theme's Dusk page, its gradient's lighter end, and a near-black page.
const PAGES = ['#053a52', '#074a69', '#0f172a', '#4c1d95'];
const mix = (hex: string, bg: string, a: number) => {
  const c = (h: string, i: number) => parseInt(h.slice(1 + 2 * i, 3 + 2 * i), 16);
  return `#${[0, 1, 2]
    .map((i) =>
      Math.round(a * c(hex, i) + (1 - a) * c(bg, i))
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
};

describe('a Timeline on a dark page', () => {
  it('draws its whens at 4.5:1 and its spine, at 55%, at 3:1 on every dark page', () => {
    const ink = defaultStrokeColor(shape('timeline-rail'), 'dark');
    expect(ink).toBe(DARK_INK.timeline);
    for (const page of PAGES) {
      expect(contrastRatio(ink, page)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(mix(ink, page, 0.55), page)).toBeGreaterThanOrEqual(3);
    }
  });
  it('leaves every other shape on a dark page, and a Timeline on a light one, as they were', () => {
    expect(defaultStrokeColor(shape('rectangle'), 'dark')).toBe(DARK_INK.stroke);
    expect(defaultStrokeColor(shape('cycle'), 'dark')).toBe(DARK_INK.stroke);
    expect(defaultStrokeColor(shape('timeline-rail'), 'light')).toBe('#0ea5e9');
  });
});

// livedocuments' docs/specs/009-elements/progress.md "On a dark page" (Work Tracker 1733): a progress bar's fill is the
// figure, so on a dark page it keeps the brand accent rather than the slate other shapes' edges take.
describe('a progress element on a dark page', () => {
  it('fills in the brand accent, readable on the dark track', () => {
    for (const kind of ['progress-bar', 'progress-ring']) {
      expect(defaultStrokeColor(shape(kind), 'dark')).toBe(DARK_INK.progress);
      expect(defaultStrokeColor(shape(kind), 'light')).toBe(DARK_INK.progress);
    }
    expect(contrastRatio(DARK_INK.progress, DARK_INK.fill)).toBeGreaterThanOrEqual(3);
  });
});

// livedocuments' docs/specs/009-elements/stat-row.md "On a dark page" (Work Tracker 1748): a stat row draws its values
// in its stroke, so on a dark page it keeps the brand accent, readable on a dark navy page.
describe('a stat row on a dark page', () => {
  it('sets its values in the brand accent, not the slate edge', () => {
    expect(defaultStrokeColor(shape('stat-row'), 'dark')).toBe(DARK_INK.progress);
    expect(defaultStrokeColor(shape('stat-row'), 'light')).toBe('#0ea5e9');
    expect(contrastRatio(DARK_INK.progress, '#0f172a')).toBeGreaterThanOrEqual(4.5);
  });
});
