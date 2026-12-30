import { describe, expect, it } from 'vitest';
import type { ArticleDrawOp } from '@liveworkspace/document-model';
import { drawArticleOps } from './article-draw';

// docs/specs/007-editor/article-pages.md "Everywhere a page goes": the writing painted onto a canvas (a PNG, a PDF's
// picture), each character 10 px wide here.
type Drawn = { words: [string, number, number, string][]; lines: [number, number, number][] };
function draw(op: Partial<Extract<ArticleDrawOp, { k: 'text' }>>): Drawn {
  const out: Drawn = { words: [], lines: [] };
  const ctx = {
    fillStyle: '',
    save() {},
    restore() {},
    measureText: (t: string) => ({ width: t.length * 10 }),
    fillText: (t: string, x: number, y: number) => out.words.push([t, x, y, ctx.fillStyle]),
    fillRect: (x: number, y: number, w: number) => out.lines.push([x, y, w]),
  };
  drawArticleOps(ctx as unknown as CanvasRenderingContext2D, [
    {
      k: 'text',
      x: 100,
      y: 50,
      text: '',
      family: 'Inter',
      size: 10,
      weight: '400',
      style: 'normal',
      color: '#000',
      ...op,
    },
  ]);
  return out;
}
const run = (text: string, extra: object = {}) => ({
  text,
  weight: '400',
  style: 'normal',
  ...extra,
});

describe('the writing painted onto a canvas', () => {
  it('draws both lines of words underlined and struck through', () => {
    expect(draw({ text: 'gone', underline: true, strike: true }).lines).toEqual([
      [100, 51.2, 40],
      [100, 47, 40],
    ]);
  });

  it('draws each stretch in its own colour, raised where it is, its lines under it alone', () => {
    const { words, lines } = draw({
      runs: [run('ab'), run('cd', { color: '#f00', underline: true }), run('2', { rise: 4 })],
    });
    expect(words).toEqual([
      ['ab', 100, 50, '#000'],
      ['cd', 120, 50, '#f00'],
      ['2', 140, 46, '#000'],
    ]);
    expect(lines).toEqual([[120, 51.2, 20]]);
  });

  it('sets a right-to-left line’s stretches leftwards from its right edge', () => {
    const { words } = draw({ runs: [run('אב'), run('גדה')], rtl: true, anchor: 'end' });
    expect(words.map(([t, x]) => [t, x])).toEqual([
      ['אב', 80],
      ['גדה', 50],
    ]);
  });
});
