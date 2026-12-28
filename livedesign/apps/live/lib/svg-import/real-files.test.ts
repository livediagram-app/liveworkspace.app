// @vitest-environment jsdom
// docs/specs/020-import-export/svg-import.md: what files drawn elsewhere write that a stricter reading loses: lines
// with no fill of their own, colours with a fallback beside them, `var()` paints, and `@import` before the rules.
import { describe, expect, it } from 'vitest';
import { savableElements } from '@livedesign/design';
import { loadCombineEngine } from '@/lib/combine/combine';
import { importSvgText } from './import-svg';

async function shapes(body: string) {
  const text = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">${body}</svg>`;
  const box = { x: 0, y: 0, width: 400, height: 400 };
  const r = await importSvgText(text, box, 'paste', { loadEngine: loadCombineEngine });
  if (r.kind !== 'shapes') throw new Error(`expected shapes, got ${r.kind}`);
  expect(savableElements(r.paths).elements).toHaveLength(r.paths.length);
  return r.paths;
}
const PAPER = '<rect width="400" height="400" fill="none" stroke="red"/>';

describe('a line under the default black fill', () => {
  it.each([
    ['a <line>', '<line x1="10" y1="10" x2="90" y2="50" stroke="#00f"/>', 0],
    ['a <polyline> of two points', '<polyline points="10,10 90,50" stroke="#00f"/>', 0],
    ['two strokes of a cross', '<path d="M6 6L18 18M6 18L18 6" stroke="#00f"/>', 1],
    ['a line there and back', '<path d="M6 6L18 18Z" stroke="#00f"/>', 0],
    ['an unfilled line there and back', '<path d="M6 6L18 18Z" fill="none" stroke="#00f"/>', 0],
  ])('lands %s as an open line', async (_name, line, more) => {
    const [, path] = await shapes(PAPER + line);
    expect(path).toMatchObject({ closed: false, strokeColor: '#0000ff', strokeWidth: 'thin' });
    expect(path!.fillColor).toBeUndefined();
    expect(path!.subpaths ?? []).toHaveLength(more);
  });

  it('keeps a line beside an area in one element, above it', async () => {
    const paths = await shapes(
      `${PAPER}<path d="M10 10h50v50z M100 100L200 100" fill="#0f0" stroke="#00f"/>`,
    );
    expect(paths).toHaveLength(3);
    expect(paths[1]).toMatchObject({ closed: true, fillColor: '#00ff00', strokeColor: '#0000ff' });
    expect(paths[2]).toMatchObject({ closed: false, strokeColor: '#0000ff' });
    expect(paths[2]!.width).toBeCloseTo(100, 0);
  });

  it('paints a dot for a line of no length with a round cap', async () => {
    const paths = await shapes(
      `${PAPER}<line x1="100" y1="100" x2="100" y2="100" stroke="#00f" stroke-width="20" stroke-linecap="round"/>`,
    );
    expect(paths).toHaveLength(2);
    expect(paths[1]).toMatchObject({ closed: true, fillColor: '#0000ff' });
    expect(paths[1]!.width).toBeCloseTo(20, 0);
  });
});

describe('a colour the importer cannot read', () => {
  const rect = (attrs: string) => `<rect width="400" height="400" ${attrs}/>`;
  it.each([
    ['the hex before it', 'style="fill:#D9D9D9;fill:color(display-p3 0.85 0.85 0.85)"', '#d9d9d9'],
    ['the attribute', 'fill="#D9D9D9" style="fill:color(display-p3 0.85 0.85 0.85)"', '#d9d9d9'],
    ['the default', 'fill="wobble"', '#000000'],
  ])('leaves %s standing', async (_name, attrs, hex) => {
    expect((await shapes(rect(attrs)))[0]!.fillColor).toBe(hex);
  });

  it('leaves the inherited paint standing, a color of currentColor too', async () => {
    const [a, b] = await shapes(
      `<g fill="#123456">${rect('fill="wobble"')}</g><g color="#654321">${rect('color="currentColor" fill="currentColor"')}</g>`,
    );
    expect(a!.fillColor).toBe('#123456');
    expect(b!.fillColor).toBe('#654321');
  });

  it("takes a var()'s fallback, one inside another too, and ignores one with none", async () => {
    const paths = await shapes(
      rect('fill="var(--fill-0, #336699)"') +
        rect('fill="var(--a, var(--b, rgb(1, 2, 3)))"') +
        rect('fill="var(--none)"'),
    );
    expect(paths.map((p) => p.fillColor)).toEqual(['#336699', '#010203', '#000000']);
  });
});

it('reads the first rule after @charset and @import lines', async () => {
  const [path] = await shapes(
    `<style>@charset "utf-8"; @import url("https://fonts.example/css?a;b"); @import url(https://fonts.example/c;d);
      .a{fill:#f00}</style><rect class="a" width="400" height="400"/>`,
  );
  expect(path!.fillColor).toBe('#ff0000');
});
