import { describe, expect, it } from 'vitest';
import { articleLineOps, articleSegmentFont, type ArticleLineSegment } from './article-line-ops';

// livedocuments/docs/specs/007-editor/article-pages.md "Text formatting (runs)", "Direction": one line of the writing
// as it is drawn without its editor.
const type = { px: 20, weight: '400', family: 'Inter', mono: 'Mono' };
const seg = (text: string, extra: Partial<ArticleLineSegment> = {}): ArticleLineSegment => ({
  text,
  b: false,
  i: false,
  ...extra,
});
const look = {
  ...type,
  x: 100,
  y: 50,
  anchor: 'start' as const,
  rtl: false,
  color: '#111111',
  accent: '#0369a1',
  codeFill: '#eeeeee',
  widthOf: (s: ArticleLineSegment) => s.text.length * 10,
};
const rects = (segments: ArticleLineSegment[], extra: object) =>
  articleLineOps(segments, { ...look, ...extra }).flatMap((o) => (o.k === 'rect' ? [o.x] : []));

describe('a line of writing', () => {
  it('measures each stretch in the face it is drawn in', () => {
    expect(articleSegmentFont(seg('a'), type)).toBe('400 20px Inter');
    expect(articleSegmentFont(seg('a', { b: true, i: true }), type)).toBe('italic 700 20px Inter');
    expect(articleSegmentFont(seg('a', { b: true }), { ...type, weight: '650' })).toBe(
      '650 20px Inter',
    );
    expect(articleSegmentFont(seg('a', { code: true }), type)).toBe('400 17.6px Mono');
    expect(articleSegmentFont(seg('1', { rise: 'ref' }), type)).toBe(
      '600 13.600000000000001px Inter',
    );
  });

  it('puts a highlight behind its own words, whichever side the line is set from', () => {
    const line = [seg('abc'), seg('de', { hl: '#ffff00' }), seg('f')];
    expect(rects(line, {})).toEqual([130]);
    expect(rects(line, { anchor: 'middle' })).toEqual([100]);
    expect(rects(line, { anchor: 'end' })).toEqual([70]);
    // Right to left from 100: "abc" takes 70 to 100, the highlight the 20 px before it.
    expect(rects(line, { anchor: 'end', rtl: true })).toEqual([50]);
  });

  it('is one plain text when one stretch makes it, raised where that is', () => {
    expect(articleLineOps([seg('2', { rise: 'sup' })], look)).toEqual([
      expect.objectContaining({ text: '2', size: 15, y: 42.5 }),
    ]);
    expect(articleLineOps([], look)).toEqual([expect.objectContaining({ text: '' })]);
    const link = articleLineOps([seg('go', { link: true, u: true })], { ...look, strike: true });
    expect(link).toEqual([
      expect.objectContaining({ color: '#0369a1', underline: true, strike: true }),
    ]);
  });
});
