import { describe, expect, it } from 'vitest';
import {
  draftOf,
  layOutPages,
  pagesOf,
  savedArticleOf,
  withDraftMade,
  type ArticleBlock,
  type ArticleFlow,
  type Tab,
} from '@liveknowledge/document';
import { DEFAULT_FIND_OPTIONS } from '@liveworkspace/workbench/lib/find/find-text';
import { findMatches } from '@/lib/find/find-matches';
import { findTargets } from '@/lib/find/find-targets';
import { replaceInTab } from '@/lib/find/find-replace';
import { throughPageLens } from '@/lib/page-edit/through-lens';
import { activeTabCommit } from './active-tab-commit';

// docs/specs/030-knowledgebase/editing.md "Edit mode" and docs/specs/007-editor/find-and-replace.md "Replace": a
// Replace All while a new page is edited. Its words are only in the draft; the saved page has none of them.

const para = (id: string, text: string): ArticleBlock => ({
  id,
  type: 'paragraph',
  runs: text ? [{ text }] : [],
});
const flowOf = (...blocks: ArticleBlock[]): ArticleFlow => ({ blocks });
const textsOf = (flow: ArticleFlow | undefined) =>
  flow?.blocks.map((b) => (b as { runs: { text: string }[] }).runs.map((r) => r.text).join(''));

const newPage: Tab = {
  id: 't1',
  name: 'Untitled Page',
  elements: [],
  pages: [{ id: 'p1', orientation: 'portrait', kind: 'article', flow: 'art-1', size: 'fit' }],
  articles: { 'art-1': flowOf(para('a', '')) },
};
const drafted = withDraftMade(
  newPage,
  flowOf(para('a', 'one alpha here'), para('b', 'two alpha there')),
  'Priya',
  1000,
);

// What Find's Replace All maps the active tab with (hooks/editor/useFindReplace.ts replaceAllIn).
const replaceAll = (t: Tab) => {
  const targets = findTargets(t, layOutPages(pagesOf(t)), { scope: 'any' });
  const { matches } = findMatches(targets, 'alpha', DEFAULT_FIND_OPTIONS, Infinity);
  return replaceInTab(t, targets, matches, 'omega').tab;
};

const editing = { current: { tabId: 't1', writer: { by: 'Priya', now: () => 2000 } } };
const noView = { current: null };

describe('activeTabCommit', () => {
  it('replaces the words of a draft the saved page does not hold, through the edit lens', () => {
    // The stored tab has none of them: a commit checked there (as it once was) changed nothing.
    expect(replaceAll(drafted)).toBe(drafted);
    const [after] = throughPageLens(editing, noView, activeTabCommit('t1', replaceAll))([drafted]);
    expect(textsOf(draftOf(after!)?.flow)).toEqual(['one omega here', 'two omega there']);
    // The saved page stays as saved until Save.
    expect(textsOf(savedArticleOf(after!))).toEqual(['']);
  });

  it('leaves the tabs as they are when the map changes nothing, the guard refuses, or the tab is gone', () => {
    const ts = [drafted];
    expect(activeTabCommit('t1', (t) => t)(ts)).toBe(ts);
    expect(activeTabCommit('t1', replaceAll, () => false)(ts)).toBe(ts);
    expect(activeTabCommit('gone', replaceAll)(ts)).toBe(ts);
  });
});
