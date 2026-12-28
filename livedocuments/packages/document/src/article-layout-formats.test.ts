import { describe, expect, it } from 'vitest';
import type { ArticleBlock, ArticleRun } from '@liveworkspace/article/article-flow';
import type { ArticleDrawOp } from '@liveworkspace/element-model/article-draw-ops';
import { estimateArticle } from './article-layout-estimate';
import { articleMarginPx } from './article-style';
import { layOutPages, pagesOf } from './page';
import type { Tab } from './index';

// docs/specs/015-api/mcp-server.md §5, docs/specs/007-editor/article-pages.md "Everywhere a page goes": the writing
// estimated without its editor is drawn as the stylesheet draws it, across pages, in either direction, with every
// format its words have.
type Of<K extends ArticleDrawOp['k']> = Extract<ArticleDrawOp, { k: K }>;
let n = 0;
const p = (runs: string | ArticleRun[], extra: object = {}): ArticleBlock => ({
  id: `b${n++}`,
  type: 'paragraph',
  runs: typeof runs === 'string' ? [{ text: runs }] : runs,
  ...extra,
});
const tabOf = (blocks: ArticleBlock[], style: object = {}): Tab =>
  ({
    id: 't',
    name: 'T',
    pages: [{ id: 'a1', orientation: 'portrait', size: 'a4', kind: 'article', flow: 'f' }],
    articles: { f: { blocks, style } },
    elements: [],
  }) as unknown as Tab;
const estimate = (blocks: ArticleBlock[], style?: object, bands?: boolean) => {
  const tab = tabOf(blocks, style);
  const laid = layOutPages(pagesOf(tab));
  const est = estimateArticle(tab, 'f', laid, '#0369a1', undefined, bands);
  const pages = [...laid, ...est.added];
  const on = <K extends ArticleDrawOp['k']>(page: number, k: K) =>
    (est.ops.get(pages[page]!.id) ?? []).filter((o): o is Of<K> => o.k === k);
  return { est, pages, on };
};
const MARGIN = articleMarginPx(undefined);

describe('the writing estimated across pages', () => {
  const lines = (count: number) => Array.from({ length: count }, (_, i) => `Line ${i}`).join('\n');

  it('draws code’s panel behind its lines on every page it reaches, never past a page’s foot', () => {
    const { pages, on } = estimate([{ id: 'c', type: 'code', text: lines(120) }]);
    expect(pages.length).toBeGreaterThan(1);
    pages.forEach((page, i) => {
      const [panel] = on(i, 'rect');
      const words = on(i, 'text');
      expect(panel!.y).toBeGreaterThanOrEqual(page.rect.y);
      expect(panel!.y + panel!.h).toBeLessThanOrEqual(page.rect.y + page.rect.height - MARGIN + 1);
      expect(words[0]!.y).toBeGreaterThan(panel!.y);
      expect(words.at(-1)!.y).toBeLessThan(panel!.y + panel!.h);
    });
  });

  it('draws a quote’s bar beside its lines on every page it reaches', () => {
    const { pages, on } = estimate([p(lines(60), { style: 'quote' })]);
    expect(pages).toHaveLength(2);
    pages.forEach((page, i) => {
      const bars = on(i, 'rect');
      expect(bars).toHaveLength(1);
      expect(bars[0]!.y).toBeGreaterThanOrEqual(page.rect.y);
      expect(bars[0]!.y + bars[0]!.h).toBeLessThanOrEqual(page.rect.y + page.rect.height);
    });
  });

  it('breaks a table row taller than a page between its lines', () => {
    const cell = (text: string) => ({ id: `r${n++}`, cells: [[{ text }]] });
    const { pages, on, est } = estimate([
      {
        id: 't',
        type: 'table',
        header: true,
        cols: [{ id: 'c', w: 1 }],
        rows: [cell('Head'), cell(lines(90))],
      },
    ]);
    expect(est.pagesUsed).toBe(pages.length);
    const words = pages.flatMap((page, i) => {
      const foot = page.rect.y + page.rect.height - MARGIN;
      for (const op of on(i, 'text')) expect(op.y).toBeLessThanOrEqual(foot);
      return on(i, 'text').map((o) => o.text);
    });
    expect(words.filter((t) => t.startsWith('Line'))).toHaveLength(90);
  });

  it.each([
    ['under its header', true],
    ['with no header', false],
  ])('starts a first row taller than a page where the table stands, %s', (_name, header) => {
    const cell = (text: string) => ({ id: `r${n++}`, cells: [[{ text }]] });
    const rows = [...(header ? [cell('Head')] : []), cell(lines(60))];
    const { pages, on } = estimate([
      { id: 't', type: 'table', header, cols: [{ id: 'c', w: 1 }], rows } as ArticleBlock,
    ]);
    expect(pages).toHaveLength(2);
    expect(on(0, 'text').map((o) => o.text)).toContain('Line 0');
    expect(on(1, 'text').map((o) => o.text)).not.toContain('Head');
  });

  it('numbers its footnotes and sets each note at the foot of its page, taking room from the writing', () => {
    const note = (fn: string): ArticleRun => ({ text: '*', fn });
    const filler = Array.from({ length: 40 }, (_, i) => p(`Filler ${i}`));
    const { on, pages, est } = estimate([
      p([{ text: 'Claim' }, note('First source.')]),
      ...filler,
      p([{ text: 'Other' }, note('Second source.')]),
    ]);
    const first = on(0, 'text');
    expect(first[0]!.runs!.map((r) => r.text)).toEqual(['Claim', '1']);
    expect(first[0]!.runs![1]).toMatchObject({ rise: expect.any(Number), weight: '600' });
    const foot = pages[0]!.rect.y + pages[0]!.rect.height - MARGIN;
    const source = first.find((o) => o.text === 'First source.')!;
    expect(source.y).toBeLessThan(foot);
    expect(source.y).toBeGreaterThan(foot - 30);
    const fillers = first.filter((o) => o.text.startsWith('Filler'));
    expect(fillers.at(-1)!.y).toBeLessThan(source.y - 20);
    const last = est.pagesUsed - 1;
    expect(on(last, 'text').map((o) => o.text)).toEqual(
      expect.arrayContaining(['Other2', 'Second source.']),
    );
  });
});

describe('the writing estimated in its own direction and formats', () => {
  it('sets right-to-left blocks from the right: words, marker, to-do box and a quote’s bar', () => {
    const li = (list: string) => ({ ...p('פריט ראשון.'), type: 'list', list }) as ArticleBlock;
    const { on, pages } = estimate([
      p('שלום עולם.'),
      li('numbered'),
      li('todo'),
      p('ציטוט', { style: 'quote' }),
    ]);
    const { x, width } = pages[0]!.rect;
    const right = x + width - MARGIN;
    const words = on(0, 'text');
    expect(words[0]).toMatchObject({ x: right, anchor: 'end', rtl: true });
    // The item's words an indent in from the right, its number in the gutter after them.
    const item = words.find((o) => o.text === 'פריט ראשון.')!;
    expect(item).toMatchObject({ x: right - 28, anchor: 'end' });
    const marker = words.find((o) => o.text === '1.')!;
    expect(marker).toMatchObject({ x: right - 22, anchor: 'start' });
    expect(on(0, 'check')[0]!.x).toBe(right - 20);
    expect(on(0, 'rect')[0]!.x).toBe(right - 3);
  });

  it('keeps a centred item’s marker in the gutter, clear of its words', () => {
    const { on, pages } = estimate([
      { ...p('Mid', { align: 'center' }), type: 'list', list: 'bullet' } as ArticleBlock,
    ]);
    const marker = on(0, 'text').find((o) => o.text === '•')!;
    expect(marker.x).toBe(pages[0]!.rect.x + MARGIN + 22);
    expect(marker.color).toBe('#0369a1');
  });

  it('draws colours, links, strikes, highlights, code and raised text', () => {
    const { on } = estimate([
      p([
        { text: 'red', color: '#dc2626' },
        { text: ' link', href: 'https://example.com' },
        { text: ' gone', s: true },
        { text: ' lit', hl: '#fef08a' },
        { text: 'x', code: true },
        { text: '2', sup: true },
      ]),
      p([{ text: 'All red', color: '#dc2626', u: true }]),
      { ...p('Done'), type: 'list', list: 'todo', checked: true } as ArticleBlock,
    ]);
    const [mixed, red, done] = on(0, 'text');
    expect(mixed!.runs).toEqual([
      { text: 'red', weight: '400', style: 'normal', color: '#dc2626' },
      { text: ' link', weight: '400', style: 'normal', color: '#0369a1', underline: true },
      { text: ' gone', weight: '400', style: 'normal', strike: true },
      { text: ' lit', weight: '400', style: 'normal' },
      expect.objectContaining({ text: 'x', family: expect.stringContaining('Mono') }),
      expect.objectContaining({ text: '2', size: 12, rise: 6 }),
    ]);
    const [lit, code] = on(0, 'rect');
    expect(lit!.fill).toBe('#fef08a');
    expect(code!.x).toBeCloseTo(lit!.x + lit!.w);
    expect(red).toMatchObject({ color: '#dc2626', underline: true });
    expect(red).not.toHaveProperty('runs');
    expect(done).toMatchObject({ strike: true, color: '#64748b' });
  });

  it('keeps a cell’s formats, an emoji before them, and a header row in the accent', () => {
    const { on } = estimate(
      [
        {
          id: 't',
          type: 'table',
          header: true,
          cols: [{ id: 'c', w: 1 }],
          rows: [
            { id: 'r0', cells: [[{ text: 'Head' }]] },
            { id: 'r1', cells: [[{ text: '😀 plain ' }, { text: 'bold', b: true }]] },
          ],
        },
      ],
      { accentHeadings: true },
    );
    const [head, cell] = on(0, 'text');
    expect(head).toMatchObject({ weight: '650', color: '#0369a1' });
    expect(on(0, 'rect')[0]!.fill).toBe('rgba(3, 105, 161, 0.09)');
    expect(cell!.runs).toEqual([
      { text: '😀 plain ', weight: '400', style: 'normal' },
      { text: 'bold', weight: '700', style: 'normal' },
    ]);
  });

  it('keeps code’s indents, tabs opened', () => {
    const { on } = estimate([{ id: 'c', type: 'code', text: 'if (x)\n\tgo\n  end' }]);
    expect(on(0, 'text').map((o) => o.text)).toEqual(['if (x)', '        go', '  end']);
  });

  it('stands blocks as far apart as the larger of their margins', () => {
    const gap = (blocks: ArticleBlock[]) => {
      const words = estimate(blocks).on(0, 'text');
      return words.at(-1)!.y - words[0]!.y;
    };
    // A 24 px line and three quarters of one: a quote's half line above it folds in.
    expect(gap([p('A'), p('B')])).toBe(42);
    expect(gap([p('A'), p('B', { style: 'quote' })])).toBeCloseTo(
      42 + (27 - 18) / 2 + 14.4 - (4 + 12.8),
    );
  });

  it('leaves the header, footer and page number to a caller that draws them', () => {
    const style = { pageNumbers: true, header: { left: 'Brief' } };
    expect(
      estimate([p('A')], style)
        .on(0, 'text')
        .map((o) => o.text),
    ).toEqual(['A', 'Brief', '1']);
    expect(
      estimate([p('A')], style, false)
        .on(0, 'text')
        .map((o) => o.text),
    ).toEqual(['A']);
  });
});
