import { describe, expect, it } from 'vitest';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { parseCss, queryHolds } from './css-parse';
import { matches, parseSelector } from './css-select';
import { hexOf, lengthPx, parseColour, parseGradient, substituteVars } from './css-values';
import { isEl, parseHtml, type PictureEl } from './html-tree';
import { createStyler } from './style';
import { createTypesetter } from './type';

// The page's own HTML and CSS read for its picture (docs/specs/030-site/site-picture.md "How it draws").
const find = (el: PictureEl, id: string): PictureEl | null => {
  if (el.attrs.get('id') === id) return el;
  for (const k of el.kids) {
    const got = isEl(k) ? find(k, id) : null;
    if (got) return got;
  }
  return null;
};
const BLACK = { r: 0, g: 0, b: 0, a: 1 };

describe('lengths', () => {
  const ctx = { em: 20, page: 1000, ch: 10, base: 400 };
  it.each([
    ['12px', 12],
    ['-0.5em', -10],
    ['50%', 200],
    ['calc(50% - 5cqi)', 150],
    ['clamp(20px,5cqi,64px)', 50],
    ['min(34ch*var,100%)', null],
    ['min(34ch*1.3,100%)', 400],
    ['calc((100% - 40px)/3)', 120],
    ['auto', null],
  ])('%s', (value, px) => expect(lengthPx(value, ctx)).toBe(px));
  it('has no answer for a percentage of nothing', () =>
    expect(lengthPx('50%', { em: 16, page: 0, ch: 0 })).toBeNull());
});

it('reads colours, mixes them and reads a gradient', () => {
  const mix = parseColour('color-mix(in srgb,#ffffff 25%,#000000)', BLACK)!;
  expect(hexOf(mix)).toBe('#404040');
  expect(parseColour('color-mix(in srgb,#102030 14%,transparent)', BLACK)!.a).toBeCloseTo(0.14);
  expect(parseColour('rgb(0 0 0 / 0.14)', BLACK)!.a).toBe(0.14);
  expect(parseGradient('linear-gradient(90deg,#fff,#000 85%)', BLACK)).toMatchObject({
    angle: 90,
    stops: [{ at: null }, { at: '85%' }],
  });
});

it('reads custom properties, their fallbacks and a loop of them', () => {
  const env = (n: string) => ({ '--a': '1px', '--b': 'var(--a)' })[n];
  expect(substituteVars('0 var(--a) var(--x,2px) var(--x,var(--a))', env)).toBe('0 1px 2px 1px');
  expect(substituteVars('var(--x)', env)).toBeNull();
});

it('answers the page’s queries for its width, at rest', () => {
  expect(queryHolds('@container ls-page (max-width: 1023px)', 834)).toBe(true);
  expect(queryHolds('@container ls-page (max-width: 639px)', 834)).toBe(false);
  expect(queryHolds('@media (prefers-reduced-motion: no-preference)', 834)).toBe(false);
  expect(queryHolds('@media (prefers-color-scheme: dark)', 834)).toBe(false);
  expect(
    parseCss('@supports (animation-timeline: view()){a{color:red}}b{color:red}', 1),
  ).toHaveLength(1);
});

describe('selectors', () => {
  const root = parseHtml(
    '<div class="a" id="top"><p id="one">x</p><p id="two" class="b c"><i id="in"></i></p></div>',
  );
  it.each([
    ['.a>p', 'one', true],
    ['.a p.b.c', 'two', true],
    ['p:first-child', 'two', false],
    ['p+p', 'two', true],
    ['.a :is(h1,p):not(.b)', 'one', true],
    ['.a :is(h1,p):not(.b)', 'two', false],
    ['.a:has(>.b>i)', 'top', true],
    ['.a:has(>i)', 'top', false],
    ['p:nth-child(n+2)', 'two', true],
    ['p:nth-child(n+2)', 'one', false],
    ['p:hover', 'one', false],
    ['[id=one]', 'one', true],
    [':where(.a) *', 'in', true],
  ])('%s on %s', (selector, id, hit) =>
    expect(matches(find(root, id)!, parseSelector(selector)!, null)).toBe(hit),
  );
});

it('settles layers, weight, order, importance and revert-layer as a browser does', () => {
  const css =
    '@layer b{.x .y{color:#111111;padding:4px;gap:9px}}.y{color:#222222;padding:revert-layer}.y{gap:1px!important}.x .y{gap:2px}';
  const root = parseHtml('<div class="x"><p class="y" id="y" style="margin:3px">a</p></div>');
  const styler = createStyler(parseCss(css, 100), 100, createTypesetter());
  const s = styler.compute(find(root, 'y')!, null);
  expect(hexOf(s.colour)).toBe('#222222');
  expect([s.px('padding-top'), s.px('row-gap'), s.px('margin-left')]).toEqual([4, 1, 3]);
});

it('reads a long page of markup and rules in time that grows with it alone', () => {
  const html = `${'<a '.repeat(20_000)}${'<p class="x">&amp;</p>'.repeat(5000)}`;
  const css = `${'.x{color:red}'.repeat(5000)}${'@media ('.repeat(2000)}`;
  expect(
    cpuMsOf(() => {
      parseHtml(html);
      parseCss(css, 400);
    }),
  ).toBeLessThan(cpuBudgetMs(1500));
});
