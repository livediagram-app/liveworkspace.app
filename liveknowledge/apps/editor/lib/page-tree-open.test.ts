// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { vi } from 'vitest';
import { cpuBudgetMs, cpuNowMs } from '@liveworkspace/vitest-config/cpu-time';
import { MAX_KNOWLEDGEBASE_PAGES, MAX_PAGE_DEPTH } from '@liveknowledge/document';
import {
  closedMark,
  firstPageOf,
  openedWithFirst,
  pagesBelow,
  revealKeyOf,
  withPageOpen,
  openParentsOf,
  subscribeOpenedPages,
  withParentsOpened,
  PAGE_TREE_KEPT,
  readOpenedPages,
  readTreeCollapsed,
  writeOpenedPages,
  writeTreeCollapsed,
} from './page-tree-open';

beforeEach(() => window.localStorage.clear());

describe('the pages opened in the tree', () => {
  it('are kept per knowledgebase, in this browser', () => {
    writeOpenedPages('k1', new Set(['a', 'b']));
    writeOpenedPages('k2', new Set(['c']));
    expect([...readOpenedPages('k1')]).toEqual(['a', 'b']);
    expect([...readOpenedPages('k2')]).toEqual(['c']);
    expect(readOpenedPages('k3').size).toBe(0);
  });

  it('forget a knowledgebase with nothing opened', () => {
    writeOpenedPages('k1', new Set(['a']));
    writeOpenedPages('k1', new Set());
    expect(window.localStorage.getItem('liveknowledge:v3:page-tree-opened')).toBe('{}');
  });

  it('keep the most recent knowledgebases, dropping the oldest', () => {
    for (let i = 0; i <= PAGE_TREE_KEPT; i++) writeOpenedPages(`k${i}`, new Set(['a']));
    expect(readOpenedPages('k0').size).toBe(0);
    expect(readOpenedPages(`k${PAGE_TREE_KEPT}`).size).toBe(1);
    // Written again, a knowledgebase is the most recent.
    writeOpenedPages('k1', new Set(['a']));
    writeOpenedPages('new', new Set(['a']));
    expect(readOpenedPages('k1').size).toBe(1);
    expect(readOpenedPages('k2').size).toBe(0);
  });

  it('read nothing from a store that is not theirs, and write nothing with no knowledgebase', () => {
    window.localStorage.setItem('liveknowledge:v3:page-tree-opened', '["a"]');
    expect(readOpenedPages('k1').size).toBe(0);
    window.localStorage.setItem('liveknowledge:v3:page-tree-opened', '{"k1":["a",7],"k2":"x"}');
    expect([...readOpenedPages('k1')]).toEqual(['a']);
    expect(readOpenedPages('k2').size).toBe(0);
    writeOpenedPages(null, new Set(['a']));
    expect(readOpenedPages(null).size).toBe(0);
  });

  it('ignore the older record of closed pages, whose meaning was the reverse', () => {
    window.localStorage.setItem('liveknowledge:v2:page-tree-closed', '{"k1":["a"]}');
    expect(readOpenedPages('k1').size).toBe(0);
  });
});

describe('the collapsed sidebar', () => {
  it('is open until collapsed, and remembered', () => {
    expect(readTreeCollapsed()).toBe(false);
    writeTreeCollapsed(true);
    expect(readTreeCollapsed()).toBe(true);
    writeTreeCollapsed(false);
    expect(readTreeCollapsed()).toBe(false);
  });
});

describe('opening the pages above a page', () => {
  // Handbook > Guides > Setup, Notes
  const pages = [{ id: 'h' }, { id: 'g', parent: 'h' }, { id: 's', parent: 'g' }, { id: 'n' }];

  it('adds every page above each one asked about, and answers the same set when nothing changes', () => {
    const none = new Set<string>();
    expect([...withParentsOpened(none, pages, ['s'])].sort()).toEqual(['g', 'h']);
    expect(withParentsOpened(none, pages, ['n', 'h'])).toBe(none);
    const both = new Set(['g', 'h']);
    expect(withParentsOpened(both, pages, ['s'])).toBe(both);
  });

  it('stops at a cycle in a damaged list', () => {
    const loop = [
      { id: 'a', parent: 'b' },
      { id: 'b', parent: 'a' },
    ];
    expect([...withParentsOpened(new Set(), loop, ['a'])]).toEqual(['b']);
  });

  it('keeps them for the knowledgebase and tells the trees on screen', () => {
    const heard = vi.fn();
    const stop = subscribeOpenedPages(heard);
    openParentsOf('k1', pages, ['s']);
    expect([...readOpenedPages('k1')].sort()).toEqual(['g', 'h']);
    expect(heard).toHaveBeenCalledWith('k1', pages, ['s']);
    stop();
    openParentsOf('k2', pages, ['s']);
    expect(heard).toHaveBeenCalledTimes(1);
    openParentsOf(null, pages, ['s']);
    expect(readOpenedPages(null).size).toBe(0);
  });
});

describe('the first page, open by default (Work Tracker 1489)', () => {
  it('is the first top-level page in tree order, a connected row skipped', () => {
    expect(firstPageOf([])).toBeNull();
    expect(
      firstPageOf([{ id: 'c', connection: true }, { id: 'a' }, { id: 'b', parent: 'a' }]),
    ).toBe('a');
    // A page whose parent comes later in a damaged list is still under it, never the first.
    expect(firstPageOf([{ id: 'b', parent: 'a' }, { id: 'a' }])).toBe('a');
    expect(firstPageOf([{ id: 'c', connection: true }])).toBeNull();
  });

  it('shows open until the reader closes it', () => {
    const none = new Set<string>();
    expect([...openedWithFirst(none, 'a')]).toEqual(['a']);
    expect(openedWithFirst(none, null)).toBe(none);
    const opened = new Set(['a']);
    expect(openedWithFirst(opened, 'a')).toBe(opened);
    const closed = new Set([closedMark('a')]);
    expect(openedWithFirst(closed, 'a')).toBe(closed);
  });

  it('closing the first page keeps a mark; opening it again drops the mark', () => {
    const closed = withPageOpen(new Set(), 'a', false, 'a');
    expect([...closed]).toEqual(['!a']);
    expect(openedWithFirst(closed, 'a').has('a')).toBe(false);
    const reopened = withPageOpen(closed, 'a', true, 'a');
    expect([...reopened]).toEqual(['a']);
    // Any other page opens and closes with no mark.
    expect([...withPageOpen(new Set(['b']), 'b', false, 'a')]).toEqual([]);
    const same = new Set(['b']);
    expect(withPageOpen(same, 'b', true, 'a')).toBe(same);
  });
});

describe('one level deep and the reveal key (Work Tracker 1622)', () => {
  // a > b > d, a > c, e
  const pages = [
    { id: 'a' },
    { id: 'b', parent: 'a' },
    { id: 'd', parent: 'b' },
    { id: 'c', parent: 'a' },
    { id: 'e' },
  ];

  it('opening a page closes every page under it, so only its direct subpages show', () => {
    expect(pagesBelow(pages, 'a')).toEqual(['b', 'd', 'c']);
    expect(pagesBelow(pages, 'e')).toEqual([]);
    expect(pagesBelow(pages, 'gone')).toEqual([]);
    const opened = withPageOpen(new Set(['b', 'e']), 'a', true, null, pagesBelow(pages, 'a'));
    expect([...opened].sort()).toEqual(['a', 'e']);
    // Closing leaves the pages under it as they were.
    expect([...withPageOpen(new Set(['a', 'b']), 'a', false, null, ['b'])]).toEqual(['b']);
  });

  it('keys the reveal on the open page and the pages above it', () => {
    expect(revealKeyOf(pages, null)).toBe('');
    expect(revealKeyOf(pages, 'd')).toBe('a/b/d');
    expect(revealKeyOf(pages, 'e')).toBe('e');
    // Moved under another page, the key changes.
    expect(
      revealKeyOf([...pages.slice(0, 2), { id: 'd', parent: 'e' }, ...pages.slice(3)], 'd'),
    ).toBe('e/d');
  });

  it('reads a full knowledgebase (500 pages, 8 levels deep) within budget', () => {
    const full = Array.from({ length: MAX_KNOWLEDGEBASE_PAGES }, (_, i) =>
      i % MAX_PAGE_DEPTH === 0 ? { id: `t${i}` } : { id: `t${i}`, parent: `t${i - 1}` },
    );
    const start = cpuNowMs();
    for (let i = 0; i < 20; i++) {
      revealKeyOf(full, `t${MAX_KNOWLEDGEBASE_PAGES - 1}`);
      pagesBelow(full, 't0');
    }
    expect(cpuNowMs() - start).toBeLessThan(cpuBudgetMs(50));
    expect(pagesBelow(full, 't0')).toHaveLength(MAX_PAGE_DEPTH - 1);
  });
});
