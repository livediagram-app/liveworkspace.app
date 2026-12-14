import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ArticleBlock, Page } from '@livedocuments/document';
import { setCurrentPageKind } from '@/lib/current-page-kind';
import {
  articleBlocksEmpty,
  articleForKeys,
  emptyArticleToOpen,
  typeKeyIntoArticle,
} from './article-key-route';
import {
  registerArticleHandle,
  setActiveArticle,
  type ArticleEditorHandle,
} from './article-editor-store';

// docs/specs/007-editor/article-pages.md "Letters always write" and "An empty article opens with the caret in its
// title" (Work Tracker 1651).

type P = Pick<Page, 'id' | 'kind' | 'flow'>;
const article: P[] = [
  { id: 'a1', kind: 'article', flow: 'f1' },
  { id: 'a2', kind: 'article', flow: 'f1' },
  { id: 'b1', kind: 'article', flow: 'f2' },
];
const slides: P[] = [{ id: 's1', kind: 'slide' }];
const infographic: P[] = [{ id: 'i1' }];

const blank: ArticleBlock[] = [
  { id: 't', type: 'paragraph', style: 'title', runs: [] },
  { id: 'p', type: 'paragraph', runs: [] },
];

afterEach(() => {
  setActiveArticle(null);
  setCurrentPageKind(null, null);
});

describe('articleForKeys', () => {
  it('is no article on any other kind of tab', () => {
    expect(articleForKeys(slides, 's1', null)).toBeNull();
    expect(articleForKeys(infographic, 'i1', null)).toBeNull();
    expect(articleForKeys([], null, null)).toBeNull();
  });

  it('is the article being worked on, else the one in view, else the first', () => {
    expect(articleForKeys(article, 'a1', 'f2')).toBe('f2');
    // An article worked on in another tab is not this tab's.
    expect(articleForKeys(article, 'b1', 'gone')).toBe('f2');
    expect(articleForKeys(article, null, null)).toBe('f1');
    expect(articleForKeys(article, 'unknown', null)).toBe('f1');
  });
});

describe('articleBlocksEmpty', () => {
  it('holds only text blocks with no characters or footnotes', () => {
    expect(articleBlocksEmpty(blank)).toBe(true);
    expect(articleBlocksEmpty([...blank, { id: 'c', type: 'code', text: '' }])).toBe(true);
    expect(articleBlocksEmpty([{ id: 'c', type: 'code', text: 'x' }])).toBe(false);
    expect(articleBlocksEmpty([{ id: 'l', type: 'list', list: 'bullet', runs: [] }])).toBe(true);
    expect(articleBlocksEmpty([{ id: 't', type: 'paragraph', runs: [{ text: 'Hi' }] }])).toBe(
      false,
    );
    expect(
      articleBlocksEmpty([{ id: 't', type: 'paragraph', runs: [{ text: '', fn: 'A note' }] }]),
    ).toBe(false);
    expect(articleBlocksEmpty([{ id: 'd', type: 'divider' }])).toBe(false);
  });
});

describe('emptyArticleToOpen', () => {
  it("is an article tab's first article while its writing is empty", () => {
    expect(emptyArticleToOpen(article, { f1: { blocks: blank } })).toBe('f1');
    const written = [{ id: 't', type: 'paragraph' as const, runs: [{ text: 'Plan' }] }];
    expect(emptyArticleToOpen(article, { f1: { blocks: written } })).toBeNull();
    expect(emptyArticleToOpen(article, {})).toBeNull();
    expect(emptyArticleToOpen(slides, { f1: { blocks: blank } })).toBeNull();
  });
});

describe('typeKeyIntoArticle', () => {
  const handleFor = (flow: string, takes = true) => {
    const typeIn = vi.fn(() => takes);
    const off = registerArticleHandle({ flow, typeIn } as unknown as ArticleEditorHandle);
    return { typeIn, off };
  };

  it('types into the article on the page in view, at its first empty block', () => {
    const f2 = handleFor('f2');
    setCurrentPageKind('article', 'b1');
    expect(typeKeyIntoArticle(article, 'L')).toBe(true);
    expect(f2.typeIn).toHaveBeenCalledWith('L', false);
    f2.off();
  });

  it('resumes at the caret of the article being worked on', () => {
    const f1 = handleFor('f1');
    setActiveArticle({
      handle: { flow: 'f1' } as ArticleEditorHandle,
      pageId: 'a1',
      selection: {} as never,
      focused: false,
    });
    expect(typeKeyIntoArticle(article, 'x')).toBe(true);
    expect(f1.typeIn).toHaveBeenCalledWith('x', true);
    f1.off();
  });

  it('leaves the key to the canvas on another tab, with no writing mounted, or where it refuses', () => {
    expect(typeKeyIntoArticle(slides, 'h')).toBe(false);
    expect(typeKeyIntoArticle(article, 'h')).toBe(false);
    const f1 = handleFor('f1', false);
    expect(typeKeyIntoArticle(article, 'h')).toBe(false);
    f1.off();
  });
});
