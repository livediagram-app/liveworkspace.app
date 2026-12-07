// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { EditorState, TextSelection } from 'prosemirror-state';
import { EditorView } from 'prosemirror-view';
import type { ArticleBlock, LaidOutPage } from '@liveknowledge/document';
import { blocksToDoc } from '@/lib/article/article-convert';
import { createArticleHandle } from './article-editor-handle';

// docs/specs/030-knowledgebase/links-and-embeds.md "What a send made": a send's embed goes in directly under the block
// the words end in, whatever the caret, and never takes an empty paragraph's place as an insert at the caret does.
const BLOCKS = [
  { id: 'p1', type: 'paragraph', runs: [{ text: 'Book the venue' }] },
  { id: 'e1', type: 'paragraph', runs: [] },
  { id: 'p2', type: 'paragraph', runs: [{ text: 'Send the invites' }] },
] as unknown as ArticleBlock[];
const page = {
  id: 'a1',
  rect: { x: 0, y: 0, width: 794, height: 1123 },
} as unknown as LaidOutPage;

let view: EditorView | null = null;
afterEach(() => {
  view?.destroy();
  view = null;
  document.body.replaceChildren();
});

function handleOver(caretIn: string) {
  const state = EditorState.create({ doc: blocksToDoc(BLOCKS) });
  let caret = 1;
  state.doc.forEach((n, pos) => {
    if (n.attrs.id === caretIn) caret = pos + 1;
  });
  view = new EditorView(document.body.appendChild(document.createElement('div')), {
    state: state.apply(state.tr.setSelection(TextSelection.create(state.doc, caret))),
  });
  return createArticleHandle({
    view,
    latest: { current: { flow: 'a', pages: [page], margin: 72, zoom: 1 } },
    committed: { current: { blocks: BLOCKS } },
    idle: { current: null },
    lastLocal: { current: 0 },
    flush: () => {},
    undoRedo: () => {},
  });
}

const ids = (blocks: readonly ArticleBlock[]) => blocks.map((b) => b.id);

describe("insertZone's after", () => {
  it('puts the zone directly under the block named, wherever the caret is', () => {
    const res = handleOver('p2').insertZone(
      { zone: 'object', width: 300, height: 200 },
      { after: 'p1' },
    );
    expect(res).not.toBeNull();
    expect(ids(res!.blocks)).toEqual(['p1', res!.id, 'e1', 'p2']);
    expect(res!.blocks[1]).toMatchObject({ type: 'zone', zone: 'object', width: 300, height: 200 });
  });

  it('keeps an empty paragraph with the caret in it, where a caret insert takes its place', () => {
    const handle = handleOver('e1');
    const res = handle.insertZone({ zone: 'object', width: 300, height: 200 }, { after: 'e1' });
    expect(ids(res!.blocks)).toEqual(['p1', 'e1', res!.id, 'p2']);
  });

  it('puts a zone under the last block, and nothing in for a block not there', () => {
    const handle = handleOver('p1');
    const res = handle.insertZone({ zone: 'object', width: 300, height: 200 }, { after: 'p2' });
    expect(ids(res!.blocks).slice(0, 4)).toEqual(['p1', 'e1', 'p2', res!.id]);
    expect(
      handle.insertZone({ zone: 'object', width: 300, height: 200 }, { after: 'gone' }),
    ).toBeNull();
  });
});
