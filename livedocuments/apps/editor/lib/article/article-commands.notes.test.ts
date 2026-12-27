import { describe, expect, it } from 'vitest';
import { EditorState, TextSelection, type Command } from 'prosemirror-state';
import type { ArticleBlock } from '@livedocuments/document';
import { blocksToDoc, docToBlocks } from './article-convert';
import { clearFormatting, toggleCode } from './article-commands';

// docs/specs/007-editor/article-pages.md "Comments and actions": a comment goes when the last of its words does, so a
// change of look over commented words leaves the comment on them.
const blocks: ArticleBlock[] = [
  {
    id: 'p',
    type: 'paragraph',
    runs: [{ text: 'Ship ' }, { text: 'Tuesday', b: true, note: 'n1' }],
  },
];
const over = (command: Command) => {
  const doc = blocksToDoc(blocks);
  let state = EditorState.create({ doc, selection: TextSelection.create(doc, 1, 13) });
  command(state, (tr) => (state = state.apply(tr)));
  return (docToBlocks(state.doc, blocks)[0] as { runs: unknown }).runs;
};

describe('commented words', () => {
  it('keep the comment as their formatting is cleared', () => {
    expect(over(clearFormatting)).toEqual([{ text: 'Ship ' }, { text: 'Tuesday', note: 'n1' }]);
  });

  it('keep the comment as they become inline code, and nothing else', () => {
    expect(over(toggleCode)).toEqual([
      { text: 'Ship ', code: true },
      { text: 'Tuesday', code: true, note: 'n1' },
    ]);
  });
});
