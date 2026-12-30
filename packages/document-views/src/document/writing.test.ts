// Most of a tab of article pages is in no element: find and diff name the articles that hold the words or changed.
import { describe, expect, it } from 'vitest';
import type { Tab } from '@liveworkspace/document-model';
import { diffView } from './__fixtures__/views';
import { findView } from './find';
import { buildViewModel } from './__fixtures__/views';

const tab = (words: string, more: object = {}): Tab =>
  ({
    id: 't1',
    name: 'Plan',
    elements: [],
    pages: [
      {
        id: 'p1',
        row: 0,
        order: 0,
        kind: 'article',
        size: 'letter',
        orientation: 'portrait',
        flow: 'a1',
      },
    ],
    articles: {
      a1: {
        blocks: [
          { id: 'b1', type: 'paragraph', style: 'title', runs: [{ text: 'Release' }] },
          {
            id: 'b2',
            type: 'paragraph',
            runs: [{ text: words }, { text: '*', fn: 'Not on a bank holiday' }],
          },
          { id: 'b3', type: 'code', text: 'ship --now' },
        ],
      },
    },
    ...more,
  }) as unknown as Tab;
const find = (q: string) => findView(buildViewModel(tab('Leaves on Tuesday')), q);
const diff = (a: Tab, b: Tab) => diffView(a, b, { since: 1, rev: 2 });

describe('an article in the find view', () => {
  it.each(['TUESDAY', 'bank holiday', 'ship --'])('is named when its writing holds %s', (q) => {
    const { text, json } = find(q);
    expect(text.split('\n').slice(1)).toEqual([
      'article a1 "Release" 1 block (view pages)',
      '1 match: 1 article',
    ]);
    expect(json.matches).toEqual([
      { ref: 'a1', kind: 'article', label: 'Release', field: 'article', path: [] },
    ]);
  });

  it('is not named when it does not', () => {
    expect(find('Wednesday').text.split('\n').at(-1)).toBe('0 matches');
  });
});

describe('pages and articles in the diff view', () => {
  it('says an article’s writing changed', () => {
    const { text, json } = diff(tab('Tuesday'), tab('Wednesday'));
    expect(text).toContain('1 change\n~ article a1 "Release" writing changed (view pages)');
    expect(json.changes).toEqual([
      {
        op: '~',
        ref: 'a1',
        kind: 'article',
        label: 'Release',
        changes: [{ field: 'writing', before: null, after: null }],
      },
    ]);
  });

  it('says which pages came and went', () => {
    const slide = {
      id: 'p2',
      row: 1,
      order: 0,
      kind: 'slide',
      orientation: 'landscape',
      size: 'slide',
      name: 'Intro',
    };
    const two = tab('Tuesday', {
      pages: [...((tab('') as { pages?: object[] }).pages ?? []), slide],
    });
    const added = diff(tab('Tuesday'), two).text.split('\n').slice(1);
    expect(added).toEqual(['+ page p2 "Intro"']);
    expect(diff(two, tab('Tuesday')).text.split('\n').slice(1)).toEqual(['- page p2 "Intro"']);
  });

  it('reads tables, passes over a divider, and says Untitled for an article with no title', () => {
    const cells = [[{ text: 'Needle' }], []];
    const plain = tab('', {
      pages: [{ id: 'p1', orientation: 'portrait', kind: 'article', flow: 'a2' }],
      articles: {
        a2: {
          blocks: [
            { id: 'd', type: 'divider' },
            {
              id: 't',
              type: 'table',
              cols: [
                { id: 'c1', w: 0.5 },
                { id: 'c2', w: 0.5 },
              ],
              rows: [{ id: 'r', cells }],
            },
          ],
        },
      },
    });
    const found = findView(buildViewModel(plain), 'needle');
    expect(found.text).toContain('article a2 "Untitled" 1 block (view pages)');
    const other = tab('', { pages: [{ id: 'p3', orientation: 'portrait' }], articles: {} });
    const { json } = diff(plain, other);
    expect(json.changes.map((c) => [c.op, c.ref, c.label])).toEqual([
      ['-', 'p1', null],
      ['+', 'p3', null],
      ['-', 'a2', 'Untitled'],
    ]);
  });

  it('says nothing for the same tab', () => {
    expect(diff(tab('Tuesday'), tab('Tuesday')).text).toContain('0 changes');
  });
});
