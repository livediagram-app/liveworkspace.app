import { describe, expect, it } from 'vitest';
import { EditorState, TextSelection } from 'prosemirror-state';
import type { ArticleAlign, ArticleBlock } from '@livedocuments/document';
import { blocksToDoc } from './article-convert';
import { sameSelectionState, selectionStateOf } from './article-selection-state';

const alignOf = (text: string, align?: ArticleAlign, type: 'paragraph' | 'list' = 'paragraph') => {
  const block = {
    id: 'b',
    type,
    ...(type === 'list' ? { list: 'bullet' } : {}),
    ...(align ? { align } : {}),
    runs: [{ text }],
  } as ArticleBlock;
  const doc = blocksToDoc([block]);
  return selectionStateOf(EditorState.create({ doc, selection: TextSelection.create(doc, 1) }))
    .align;
};

// docs/specs/007-editor/article-pages.md "Direction": the default alignment is the block's start.
describe('the alignment the toolbar shows', () => {
  it.each([
    ['English, nothing set', 'Hello שלום', undefined, 'left'],
    ['Hebrew, nothing set', 'שלום world', undefined, 'right'],
    ['Arabic after a number, nothing set', '12. مرحبا', undefined, 'right'],
    ['no letter yet', '', undefined, 'left'],
    ['Hebrew, centred', 'שלום', 'center', 'center'],
    ['Hebrew, justified', 'שלום', 'justify', 'justify'],
    ['English, right', 'Hello', 'right', 'right'],
  ] as const)('%s', (_, text, set, shown) => {
    expect(alignOf(text, set)).toBe(shown);
  });

  it('reads a list item the same way', () => {
    expect(alignOf('שלום', undefined, 'list')).toBe('right');
  });
});

// docs/specs/013-workspace/send-to-plan.md "What it sends": what makes the toolbar's Send to Plan available.
describe('whether there are words to send', () => {
  const at = (text: string, from = 1, to = from) => {
    const doc = blocksToDoc([{ id: 'b', type: 'paragraph', runs: [{ text }] } as ArticleBlock]);
    return selectionStateOf(
      EditorState.create({ doc, selection: TextSelection.create(doc, from, to) }),
    );
  };

  it.each([
    ['a caret in words', at('Ship it'), true],
    ['words picked', at('Ship it', 1, 5), true],
    ['only a space picked', at('Ship it', 5, 6), false],
    ['an empty paragraph', at(''), false],
  ] as const)('%s', (_, state, inWords) => {
    expect(state.inWords).toBe(inWords);
  });

  it('is a change of its own, so typing the first word redraws the toolbar', () => {
    expect(sameSelectionState(at(''), at('S'))).toBe(false);
  });
});
