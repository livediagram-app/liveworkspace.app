import { describe, expect, it } from 'vitest';
import {
  MAX_ARTICLE_BLOCK_TEXT,
  MAX_ARTICLE_CELL_TEXT,
  runsPlainText,
  type ArticleBlock,
  type Element,
  type Tab,
  type TextRun,
} from '@livedocuments/document';
import { replaceInRuns, replaceInString, replaceInTab } from './find-replace';
import { findMatches } from './find-matches';
import { findTargets } from './find-targets';
import { DEFAULT_FIND_OPTIONS } from '@liveworkspace/workbench/lib/find/find-text';
import { fixtureTab, rowsOf, tableTab } from '@/test/find-fixture';

// docs/specs/007-editor/find-and-replace.md "Replace".
describe('replaceInRuns', () => {
  const runs = [{ text: 'Our ' }, { text: 'pl', b: true }, { text: 'an is a plan.' }];

  it('gives the new words the formatting of the run the match starts in', () => {
    // "plan" starts in the bold run and ends in the plain one.
    expect(replaceInRuns(runs, [[4, 8]], 'scheme')).toEqual([
      { text: 'Our ' },
      { text: 'scheme', b: true },
      { text: ' is a plan.' },
    ]);
  });

  it('swaps several ranges, one at a run boundary, and deletes with empty words', () => {
    expect(
      replaceInRuns(
        [{ text: 'ab' }, { text: 'cd', i: true }],
        [
          [0, 1],
          [2, 3],
        ],
        'X',
      ),
    ).toEqual([{ text: 'Xb' }, { text: 'Xd', i: true }]);
    expect(replaceInRuns([{ text: 'abc' }], [[0, 3]], '')).toEqual([{ text: '' }]);
  });

  it('swaps a range running across three runs', () => {
    expect(
      replaceInRuns([{ text: 'ab' }, { text: 'cd', b: true }, { text: 'ef' }], [[1, 5]], '-'),
    ).toEqual([{ text: 'a-' }, { text: '', b: true }, { text: 'f' }]);
  });

  it('swaps ranges in a plain string', () => {
    expect(
      replaceInString(
        'plan a plan',
        [
          [0, 4],
          [7, 11],
        ],
        'map',
      ),
    ).toBe('map a map');
  });
});

describe('replaceInTab', () => {
  const tab = fixtureTab();
  const targets = findTargets(tab, rowsOf(tab), { scope: 'any' });
  const { matches } = findMatches(targets, 'plan', DEFAULT_FIND_OPTIONS);

  it('replaces every match in one new tab, the writing and the elements alike', () => {
    const out = replaceInTab(tab, targets, matches, 'map');
    expect(out.count).toBe(matches.length);
    expect(out.held).toBe(0);
    const after = findTargets(out.tab, rowsOf(out.tab), { scope: 'any' });
    expect(findMatches(after, 'plan', DEFAULT_FIND_OPTIONS).matches).toEqual([]);
    const blocks = out.tab.articles!.f1!.blocks;
    expect(blocks[1]).toEqual({
      id: 'body',
      type: 'paragraph',
      runs: [{ text: 'Our ' }, { text: 'map', b: true }, { text: ' is a map.' }],
    });
    expect(blocks[3]).toEqual({ id: 'code', type: 'code', text: 'map()' });
    // A divider is untouched.
    expect(blocks[4]).toBe(tab.articles!.f1!.blocks[4]);
    const byId = new Map(
      out.tab.elements.map((e) => [e.id, e as Element & Record<string, unknown>]),
    );
    expect(byId.get('table')!.cells).toEqual([
      ['map', 'Owner'],
      ['map B', 'Sam'],
    ]);
    expect(byId.get('checklist')!.checklistItems).toEqual([{ text: 'Write the map', done: false }]);
    expect(byId.get('box')!.pageTitle).toBe('A map title');
  });

  it('keeps a rich label its runs, with the label their text', () => {
    const out = replaceInTab(tab, targets, matches, 'map');
    const sticky = out.tab.elements.find((e) => e.id === 'sticky') as Element & {
      richText: TextRun[];
      label: string;
    };
    expect(sticky.richText).toEqual([{ text: 'Sticky ' }, { text: 'map', bold: true }]);
    expect(sticky.label).toBe(runsPlainText(sticky.richText));
  });

  it('writes a label alone when its runs no longer say it', () => {
    const odd = fixtureTab({
      elements: tab.elements.map((e) =>
        e.id === 'sticky' ? ({ ...e, richText: [{ text: 'other' }] } as Element) : e,
      ),
    });
    const t = findTargets(odd, rowsOf(odd), { scope: 'any' });
    const out = replaceInTab(
      odd,
      t,
      findMatches(t, 'sticky', DEFAULT_FIND_OPTIONS).matches,
      'Note',
    );
    const sticky = out.tab.elements.find((e) => e.id === 'sticky') as Element & { label: string };
    expect(sticky.label).toBe('Note plan');
  });

  it('passes over held matches and counts them', () => {
    const t = findTargets(tab, rowsOf(tab), { scope: 'text' });
    const m = findMatches(t, 'plan', DEFAULT_FIND_OPTIONS).matches;
    const out = replaceInTab(tab, t, m, 'map');
    expect(out.held).toBe(1);
    expect(out.count).toBe(m.length - 1);
    const checklist = out.tab.elements.find((e) => e.id === 'checklist') as Element & {
      checklistItems: { text: string }[];
    };
    expect(checklist.checklistItems[0]!.text).toBe('Write the plan');
  });

  // A footnote's reference is stored as an asterisk: Find never takes it for one, so Replace never swaps or deletes a
  // footnote (docs/specs/007-editor/find-and-replace.md "What is searched").
  it('never matches a footnote reference, so Replace keeps every footnote', () => {
    const noted = {
      ...tab,
      articles: {
        f1: {
          blocks: [
            {
              id: 'fn',
              type: 'paragraph' as const,
              runs: [{ text: 'Price*' }, { text: '*', fn: 'Before tax.' }, { text: ' rose' }],
            },
          ],
        },
      },
    };
    const t = findTargets(noted, rowsOf(noted), { scope: 'any' });
    const stars = findMatches(t, '*', DEFAULT_FIND_OPTIONS).matches;
    // The typed asterisk alone.
    expect(stars.map((m) => [t[m.target]!.key, m.start, m.end])).toEqual([['b:f1:fn', 5, 6]]);
    const out = replaceInTab(noted, t, stars, '');
    expect(out.tab.articles!.f1!.blocks[0]).toEqual({
      id: 'fn',
      type: 'paragraph',
      runs: [{ text: 'Price' }, { text: '*', fn: 'Before tax.' }, { text: ' rose' }],
    });
    // A match never runs across a reference either.
    expect(findMatches(t, '* rose', DEFAULT_FIND_OPTIONS).matches).toEqual([]);
  });

  it('answers the same tab when nothing changes, and refits what does', () => {
    expect(replaceInTab(tab, targets, [], 'x').tab).toBe(tab);
    const refitted: string[] = [];
    replaceInTab(tab, targets, matches, 'map', (el) => {
      refitted.push(el.id);
      return el;
    });
    expect(refitted.sort()).toEqual(['box', 'checklist', 'sticky', 'table']);
  });
});

// Work Tracker 1809: an article table's cells are searched and replaced like the rest of the writing
// (docs/specs/007-editor/find-and-replace.md "What is searched", "Replace").
describe('Find and Replace in an article table', () => {
  const tab = tableTab();
  const targets = findTargets(tab, rowsOf(tab), { scope: 'any' });
  const found = (query: string) => findMatches(targets, query, DEFAULT_FIND_OPTIONS).matches;
  const table = (t: typeof tab) => {
    const b = t.articles!.f1!.blocks[1]!;
    if (b.type !== 'table') throw new Error('not a table');
    return b;
  };

  it("counts the matches in the table's cells, the header row's included", () => {
    // Two in the paragraph, then the header cell, the bold one and the one after a line break.
    const m = found('apples');
    expect(m).toHaveLength(5);
    expect(m.slice(2).map((x) => [targets[x.target]!.key, x.start, x.end])).toEqual([
      ['b:f1:tbl:r-1:c-2', 0, 6],
      ['b:f1:tbl:r-2:c-1', 4, 10],
      ['b:f1:tbl:r-3:c-2', 6, 12],
    ]);
  });

  it('never matches across two cells', () => {
    // "Fruit" ends one cell and "apples" starts the next.
    expect(found('Fruitapples')).toEqual([]);
    expect(found('Fruit apples')).toEqual([]);
    expect(found('Fruit\tapples')).toEqual([]);
    expect(found('Fruit\napples')).toEqual([]);
  });

  it('replaces one match in its cell, the rest of the table as it was', () => {
    const m = found('apples');
    const out = replaceInTab(tab, targets, [m[3]!], 'pears');
    expect(out.count).toBe(1);
    const before = table(tab);
    const after = table(out.tab);
    expect(after.rows[1]!.cells[0]).toEqual([{ text: 'red ' }, { text: 'pears', b: true }]);
    expect(after.rows[0]).toBe(before.rows[0]);
    expect(after.rows[2]).toBe(before.rows[2]);
    expect(after.rows[1]!.cells[1]).toBe(before.rows[1]!.cells[1]);
    expect(after.cols).toBe(before.cols);
    expect(out.tab.articles!.f1!.blocks[0]).toBe(tab.articles!.f1!.blocks[0]);
  });

  it('replaces all in one new tab, every cell with a match changed, formatting, breaks and footnotes kept', () => {
    const out = replaceInTab(tab, targets, found('apples'), 'pears');
    expect(out.count).toBe(5);
    const after = table(out.tab);
    expect(after.rows.map((r) => r.cells)).toEqual([
      [[{ text: 'Fruit' }], [{ text: 'pears' }]],
      [[{ text: 'red ' }, { text: 'pears', b: true }], []],
      [[{ text: 'Price' }, { text: '*', fn: 'Before tax.' }], [{ text: 'green\npears' }]],
    ]);
    expect(out.tab.articles!.f1!.blocks[0]).toEqual({
      id: 'intro',
      type: 'paragraph',
      runs: [{ text: 'pears and more pears' }],
    });
    const again = findTargets(out.tab, rowsOf(out.tab), { scope: 'any' });
    expect(findMatches(again, 'apples', DEFAULT_FIND_OPTIONS).matches).toEqual([]);
    // The tab it came from is untouched, so undoing the one edit gives the words back.
    expect(table(tab).rows[0]!.cells[1]).toEqual([{ text: 'apples' }]);
  });

  it("never swaps a footnote's reference in a cell", () => {
    expect(found('*')).toEqual([]);
    expect(found('Price*')).toEqual([]);
  });

  it('passes over the cells a Viewer finds', () => {
    const t = findTargets(tab, rowsOf(tab), { scope: false });
    const out = replaceInTab(tab, t, findMatches(t, 'apples', DEFAULT_FIND_OPTIONS).matches, 'x');
    expect(out).toEqual({ tab, count: 0, held: 5, full: 0 });
  });
});

describe('text the new words would take past the most it holds', () => {
  const long = (n: number) => `plan ${'x'.repeat(n - 5)}`;
  it('keeps its words whole, and says how many matches it left', () => {
    const base = fixtureTab();
    const flow = Object.keys(base.articles!)[0]!;
    const blocks: ArticleBlock[] = [
      { id: 'full', type: 'paragraph', runs: [{ text: long(MAX_ARTICLE_BLOCK_TEXT) }] },
      { id: 'code', type: 'code', text: long(MAX_ARTICLE_BLOCK_TEXT) },
      {
        id: 't',
        type: 'table',
        cols: [{ id: 'c', w: 1 }],
        rows: [{ id: 'r', cells: [[{ text: long(MAX_ARTICLE_CELL_TEXT) }]] }],
      },
      { id: 'short', type: 'paragraph', runs: [{ text: 'A plan' }] },
    ];
    const tab: Tab = {
      ...base,
      elements: [],
      articles: { [flow]: { ...base.articles![flow]!, blocks } },
    };
    const targets = findTargets(tab, rowsOf(tab), { scope: 'any' });
    const { matches } = findMatches(targets, 'plan', DEFAULT_FIND_OPTIONS);
    const out = replaceInTab(tab, targets, matches, 'scheme');
    expect(out).toMatchObject({ count: 1, held: 0, full: 3 });
    const after = out.tab.articles![flow]!.blocks;
    expect(after.slice(0, 3)).toEqual(blocks.slice(0, 3));
    expect(after[3]).toMatchObject({ runs: [{ text: 'A scheme' }] });
    // Shorter words still go in.
    expect(replaceInTab(tab, targets, matches, 'map')).toMatchObject({ count: 4, full: 0 });
  });
});
