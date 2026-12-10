// @vitest-environment jsdom
import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { ArticleBlock } from '@livedocuments/document';
import { useEmptyArticleCaret } from './useEmptyArticleCaret';

// docs/specs/007-editor/article-pages.md "An empty article opens with the caret in its title" (Work Tracker 1651):
// a new Blank Article showed "Title" with no caret, and the first keys went to the canvas's shortcuts.

const blank: ArticleBlock[] = [
  { id: 't', type: 'paragraph', style: 'title', runs: [] },
  { id: 'p', type: 'paragraph', runs: [] },
];
const written: ArticleBlock[] = [{ id: 't', type: 'paragraph', runs: [{ text: 'Plan' }] }];
const pages = [{ id: 'a1', kind: 'article', flow: 'f1', orientation: 'portrait' }];

type Props = { tab: string; blocks: ArticleBlock[]; editable: boolean };

function setup(initial: Props) {
  const requestFocus = vi.fn();
  const hook = renderHook(
    ({ tab, blocks, editable }: Props) =>
      useEmptyArticleCaret(
        { id: tab, pages },
        { editable, flows: { f1: { blocks } }, requestFocus },
      ),
    { initialProps: initial },
  );
  return { requestFocus, ...hook };
}

describe('useEmptyArticleCaret', () => {
  it("asks for the title's caret once as an empty article opens", () => {
    const { requestFocus, rerender } = setup({ tab: 't1', blocks: blank, editable: true });
    expect(requestFocus).toHaveBeenCalledTimes(1);
    expect(requestFocus).toHaveBeenCalledWith('f1', 'start', document.body);
    // Written in, then emptied again: the caret stays where the person has it.
    rerender({ tab: 't1', blocks: written, editable: true });
    rerender({ tab: 't1', blocks: blank, editable: true });
    expect(requestFocus).toHaveBeenCalledTimes(1);
  });

  it('asks again when its tab is switched back to', () => {
    const { requestFocus, rerender } = setup({ tab: 't1', blocks: blank, editable: true });
    rerender({ tab: 't2', blocks: blank, editable: true });
    rerender({ tab: 't1', blocks: blank, editable: true });
    expect(requestFocus).toHaveBeenCalledTimes(3);
  });

  it('asks nothing for writing with text in it, or for someone who may not write', () => {
    expect(
      setup({ tab: 't1', blocks: written, editable: true }).requestFocus,
    ).not.toHaveBeenCalled();
    expect(
      setup({ tab: 't1', blocks: blank, editable: false }).requestFocus,
    ).not.toHaveBeenCalled();
  });

  it('asks nothing without the writing (a page slide presenting)', () => {
    expect(() => renderHook(() => useEmptyArticleCaret({ id: 't1', pages }, null))).not.toThrow();
  });
});
