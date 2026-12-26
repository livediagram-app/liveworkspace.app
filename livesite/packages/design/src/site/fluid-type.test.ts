// Fluid type (docs/specs/030-site/site-model.md "Responsive with no work"): a text style scales with the page's
// width through its Phone, Tablet and Desktop sizes, and a big heading is held to its Tablet cap, so a Split layout's
// headline at a tablet's width keeps the shape it has at Desktop.
import { describe, expect, it } from 'vitest';
import { THEME_PRESETS } from './presets';
import { fluidSize, READABLE_TYPE, textStyleSpec } from './theme';
import { BREAKPOINT_WIDTHS, type SiteTheme } from './types';

/** What a fluidSize expression gives at a page `width` px wide (1cqi is a hundredth of the width). */
function sizeAt(css: string, width: number): number {
  if (css.endsWith('px') && !css.startsWith('clamp')) return parseFloat(css);
  const line = (expr: string) => {
    const [, a, b] = /(-?[\d.]+)px \+ (-?[\d.]+)cqi/.exec(expr)!;
    return Number(a) + (Number(b) * width) / 100;
  };
  const [, lo, inner, hi] = /^clamp\(([\d.]+)px, (.*), ([\d.]+)px\)$/.exec(css)!;
  const pick = /^(max|min)\((.*)\)$/.exec(inner!);
  let v: number;
  if (pick) {
    const [l, h] = pick[2]!.split(/, (?=-?[\d.]+px)/).map(line);
    v = pick[1] === 'max' ? Math.max(l!, h!) : Math.min(l!, h!);
  } else v = line(inner!);
  return Math.min(Number(hi), Math.max(Number(lo), v));
}

const { phone: P, tablet: T, desktop: D } = BREAKPOINT_WIDTHS;
const big: SiteTheme = {
  ...THEME_PRESETS[0]!.theme,
  type: { ...THEME_PRESETS[0]!.theme.type, scale: 1.75, baseSize: 20 },
};

describe('fluidSize', () => {
  it('is a fixed size when Phone and Desktop agree', () => {
    expect(fluidSize(17, 17)).toBe('17px');
    expect(fluidSize(17, 17.1, 30)).toBe('17.1px');
  });

  it('is one straight line from Phone to Desktop with no Tablet size, or one on that line', () => {
    const css = fluidSize(40, 80);
    expect(css).not.toMatch(/max|min\(/);
    expect(sizeAt(css, P)).toBeCloseTo(40, 0);
    expect(sizeAt(css, D)).toBeCloseTo(80, 0);
    const onLine = 40 + (40 * (T - P)) / (D - P);
    expect(fluidSize(40, 80, onLine)).toBe(css);
  });

  it('bends up through a Tablet size under the line, never jumping between the three widths', () => {
    const css = fluidSize(56, 129, 72);
    expect(css).toContain('max(');
    expect(sizeAt(css, P)).toBeCloseTo(56, 0);
    expect(sizeAt(css, T)).toBeCloseTo(72, 0);
    expect(sizeAt(css, D)).toBeCloseTo(129, 0);
    expect(sizeAt(css, 300)).toBe(56);
    expect(sizeAt(css, 2000)).toBe(129);
    for (let w = P; w < D; w += 7)
      expect(sizeAt(css, w + 7)).toBeGreaterThanOrEqual(sizeAt(css, w));
  });

  it('bends down through a Tablet size over the line', () => {
    const css = fluidSize(40, 80, 70);
    expect(css).toContain('min(');
    expect(sizeAt(css, T)).toBeCloseTo(70, 0);
    expect(sizeAt(css, P)).toBeCloseTo(40, 0);
    expect(sizeAt(css, D)).toBeCloseTo(80, 0);
  });
});

describe('Tablet sizes', () => {
  it('holds a steep scale’s headings to their Tablet caps, between Phone and Desktop', () => {
    for (const id of ['display', 'h1', 'h2', 'h3'] as const) {
      const s = textStyleSpec(big, id);
      expect(s.tablet).toBeLessThanOrEqual(READABLE_TYPE.tabletMax[id]!);
      expect(s.tablet).toBeGreaterThanOrEqual(s.phone);
    }
    const display = textStyleSpec(big, 'display');
    expect(display.desktop).toBeGreaterThan(100);
    expect(display.tablet).toBe(READABLE_TYPE.tabletMax.display);
  });

  it('leaves a style its cap does not reach on the line from Phone to Desktop', () => {
    for (const id of ['lead', 'body', 'small', 'eyebrow'] as const) {
      const s = textStyleSpec(big, id);
      const onLine = s.phone + ((s.desktop - s.phone) * (T - P)) / (D - P);
      expect(s.tablet).toBeCloseTo(onLine, 1);
    }
  });
});
