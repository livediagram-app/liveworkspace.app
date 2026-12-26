import { describe, expect, it } from 'vitest';
import { EditorState, TextSelection } from 'prosemirror-state';
import type { ArticleBlock } from '@liveknowledge/document';
import { setBlockStyle } from './article-block-commands';
import { blocksToDoc, docToBlocks } from './article-convert';

// docs/specs/007-editor/article-pages.md "Writing": a block made Code, or Code made text, keeps its lines.
const turned = (block: ArticleBlock, style: 'code' | 'body') => {
  const doc = blocksToDoc([block]);
  let state = EditorState.create({ doc, selection: TextSelection.create(doc, 1) });
  setBlockStyle(style)(state, (tr) => (state = state.apply(tr)));
  return docToBlocks(state.doc)[0];
};

describe('line breaks as a block turns into another', () => {
  it('keeps the lines of a paragraph made Code', () => {
    const out = turned({ id: 'p', type: 'paragraph', runs: [{ text: 'one\ntwo' }] }, 'code');
    expect(out).toMatchObject({ type: 'code', text: 'one\ntwo' });
  });

  it('keeps the lines of Code made text', () => {
    const out = turned({ id: 'c', type: 'code', text: 'one\n  two' }, 'body');
    expect(out).toMatchObject({ type: 'paragraph', runs: [{ text: 'one\n  two' }] });
  });
});
