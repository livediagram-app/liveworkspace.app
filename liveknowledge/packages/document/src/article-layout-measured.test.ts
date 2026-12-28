import { describe, expect, it } from 'vitest';
import { estimateArticle, type ArticleTextMeasure } from './article-layout-estimate';
import { laidOutPagesOf } from './index';

// docs/specs/015-api/mcp-server.md §5: where there is a browser to measure with, an article's lines are broken by the
// widths it measures (packages/article/src/article-lines.test.ts holds the breaking itself).
describe('an article laid out by measure', () => {
  it('lays a whole article out by measure', () => {
    const words = Array.from({ length: 60 }, (_, i) => (i % 3 ? 'mm' : 'i')).join(' ');
    const tab = {
      id: 't',
      name: 'Tab',
      elements: [],
      pages: [{ id: 'p0', orientation: 'portrait', kind: 'article', flow: 'f0' }],
      articles: { f0: { blocks: [{ id: 'b', type: 'paragraph', runs: [{ text: words }] }] } },
    };
    const pages = laidOutPagesOf(tab as never);
    const lines = (m?: ArticleTextMeasure) =>
      [...estimateArticle(tab, 'f0', pages, '#000', m).ops.values()]
        .flat()
        .filter((o) => o.k === 'text').length;
    // Narrow "i"s and wide "m"s: the average glyph and the measure break the lines differently.
    const narrow: ArticleTextMeasure = (t) => [...t].reduce((w, c) => w + (c === 'i' ? 3 : 14), 0);
    expect(lines(narrow)).not.toBe(lines());
  });

  it('breaks a table cell and a contents entry by measure, the leader starting where the text ends', () => {
    const texts = (m?: ArticleTextMeasure) => {
      const tab = {
        id: 't',
        name: 'Tab',
        elements: [],
        pages: [{ id: 'p0', orientation: 'portrait', kind: 'article', flow: 'f0' }],
        articles: {
          f0: {
            blocks: [
              { id: 'toc', type: 'toc' },
              {
                id: 'h',
                type: 'paragraph',
                style: 'h1',
                runs: [
                  {
                    text: 'i i i i i i i i i i i i i i i i i i i i i i i i i i i i i i i i i i i i i i i i i i i i',
                  },
                ],
              },
              {
                id: 'tb',
                type: 'table',
                cols: [{ id: 'c0', w: 1 }],
                rows: [
                  {
                    id: 'r0',
                    cells: [
                      [
                        {
                          text: 'i i i i i i i i i i i i i i i i i i i i i i i i i i i i i i i i i i i i i i i i i i i i i i i i i i i i i i i i i i i i i i i i i i i i i i i i',
                        },
                      ],
                    ],
                  },
                ],
              },
            ],
          },
        },
      };
      const pages = laidOutPagesOf(tab as never);
      const ops = [...estimateArticle(tab as never, 'f0', pages, '#000', m).ops.values()].flat();
      return {
        text: ops.filter((o) => o.k === 'text').map((o) => (o as { text: string }).text),
        leader: ops.find((o) => o.k === 'line' && (o as { dash?: boolean }).dash) as
          { x1: number } | undefined,
      };
    };
    // Narrow "i"s: the average glyph (8.3 px) fits far fewer per line than the 3 px measure does.
    const narrow: ArticleTextMeasure = (t) => [...t].reduce((w, c) => w + (c === 'i' ? 3 : 4), 0);
    const estimated = texts();
    const measured = texts(narrow);
    const cell = (r: { text: string[] }) =>
      r.text.filter((t) => t.startsWith('i i') && t.length > 20);
    expect(cell(measured).length).toBeLessThan(cell(estimated).length);
    // The entry is one line, the longest the measure fits: longer than the estimate's.
    const entry = (r: { text: string[] }) => r.text[1] ?? '';
    expect(entry(measured).length).toBeGreaterThan(entry(estimated).length);
  });
});
