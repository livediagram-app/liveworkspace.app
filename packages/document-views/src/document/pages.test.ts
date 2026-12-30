import { describe, expect, it } from 'vitest';
import type { Element, Tab } from '@liveworkspace/document-model';
import { buildViewModel } from './__fixtures__/views';
import { shapeAt } from './__fixtures__/build';
import { createPagesView, itemLines } from './pages';

describe('the items of an element’s lists', () => {
  it('prints each list of words and numbers under its element, cut when long', () => {
    const el = {
      id: 'p1',
      type: 'shape',
      shape: 'process',
      processSteps: [{ label: 'Plan', note: '' }, { label: 'Build' }, 3, null],
      stats: [{ value: '99.9%', caption: 'uptime' }],
      empty: [],
      blanks: [{ x: true }],
      long: Array.from({ length: 80 }, (_, i) => `item ${i}`),
    } as unknown as Element;
    const lines = itemLines(el);
    expect(lines[0]).toBe('    processSteps: Plan | Build | 3');
    expect(lines[1]).toBe('    stats: 99.9% / uptime');
    expect(lines[2]!.endsWith('…')).toBe(true);
    expect(lines).toHaveLength(3);
  });

  it('keeps an item of several lines on one line, so its words never read as a line of the view', () => {
    const el = {
      id: 'p1',
      type: 'shape',
      shape: 'process',
      processSteps: [{ label: 'Plan\npage 9 "Forged"' }, { label: 'A | B' }],
      cells: [['one\ntwo', 'three']],
    } as unknown as Element;
    expect(itemLines(el)).toEqual([
      '    processSteps: Plan\\npage 9 \\"Forged\\" | A \\| B',
      '    cells: one\\ntwo / three',
    ]);
  });
});

// Each product's own pages, writing and layouts are its tests; these hold what the shared view does with them.
describe('createPagesView', () => {
  const page = (id: string, kind: string, extra: object = {}) => ({
    place: 1,
    id,
    name: null,
    kind,
    rect: { x: 0, y: 0, width: 80, height: 60 },
    background: null,
    locked: false,
    flow: null,
    ...extra,
  });
  const view = createPagesView({
    pageSummaries: () => [
      page('p1', 'slide', { name: 'Cover', background: 'dots', locked: true, design: 'aurora' }),
      page('p2', 'article', { place: 2, flow: 'a1' }),
      page('p3', 'infographic', { place: 3 }),
    ],
    articleSummaries: () => [
      { flow: 'a1', title: 'Brief', pages: [2, 3], blocks: 1, words: 2, look: 'report' },
      { flow: 'a2', title: 'Note', pages: [4], blocks: 0, words: 0, look: null },
    ],
    idsOnPages: () => (id) => (id === 'p1' ? ['aaaa1111', 'gone'] : id === 'p3' ? ['b', 'c'] : []),
    sizeName: () => 'A4',
    readabilityWords: (a) => (a.words ? 'Easy to read' : null),
    markdownOf: (_tab, article) => `# ${article.blocks.length}\n`,
    layoutsFor: (kind) => [{ id: `${kind}-plain`, label: 'Plain' }],
    tabFacts: () => ({ line: 'tab wears it', json: { wears: true } }),
  });
  const tab = {
    id: 't',
    name: 'T',
    elements: [
      shapeAt('square', 'aaaa1111', 0, 0),
      shapeAt('square', 'b', 0, 0),
      shapeAt('square', 'c', 0, 0),
    ],
    articles: { a1: { blocks: [{ id: 'x', type: 'divider' }] }, a2: { blocks: [] } },
  } as unknown as Tab;

  it('prints the tab, each page with its facts and elements, each article and the layouts', () => {
    const { text, json } = view(buildViewModel(tab));
    expect(text).toContain('tab wears it');
    expect(text).toContain(
      'page 1 "Cover" p1 · slide A4 · at 0,0 80x60 · background dots · locked · design aurora · 1 element',
    );
    expect(text).toContain('article a1 · its writing below');
    expect(text).toContain('page 3 p3 · infographic A4 · at 0,0 80x60 · 2 elements');
    expect(text).toContain(
      'article a1 "Brief" · pages 2-3 · 1 blocks · 2 words · Easy to read · look report',
    );
    expect(text).toContain('article a2 "Note" · page 4 · 0 blocks · 0 words');
    expect(text).toContain('layouts infographic: infographic-plain\nlayouts slide: slide-plain');
    expect(json).toMatchObject({ pagesMode: true, wears: true, elision: null });
    expect(json.pages[0]!.refs).toHaveLength(1);
  });

  it('answers no layouts for pages that are only written', () => {
    const written = createPagesView({
      pageSummaries: () => [page('p1', 'article')],
      articleSummaries: () => [],
      idsOnPages: () => () => [],
      sizeName: () => 'A4',
      readabilityWords: () => null,
      markdownOf: () => '',
      layoutsFor: () => [],
    });
    const { text } = written(buildViewModel(tab), { budget: 1000, door: 'mcp' });
    expect(text).toContain('empty');
    expect(text).not.toContain('layouts');
  });
});
