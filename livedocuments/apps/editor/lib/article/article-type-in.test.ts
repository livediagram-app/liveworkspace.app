// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { EditorState, NodeSelection, TextSelection } from 'prosemirror-state';
import { EditorView } from 'prosemirror-view';
import type { ArticleBlock } from '@livedocuments/document';
import { blocksToDoc, docToBlocks } from './article-convert';
import {
  emptyArticleCaret,
  firstEmptyBlockPos,
  typeInSelection,
  typeIntoWriting,
  writingIsEmpty,
} from './article-type-in';

// docs/specs/007-editor/article-pages.md "An empty article opens with the caret in its title", "A press on the
// blank paper" and "Letters always write" (Work Tracker 1651).

const blank: ArticleBlock[] = [
  { id: 't', type: 'paragraph', style: 'title', runs: [] },
  { id: 'p', type: 'paragraph', runs: [] },
];
const written: ArticleBlock[] = [
  { id: 't', type: 'paragraph', style: 'title', runs: [{ text: 'Plan' }] },
  { id: 'p', type: 'paragraph', runs: [] },
  { id: 'q', type: 'paragraph', runs: [{ text: 'Body' }] },
];
const full: ArticleBlock[] = [
  { id: 't', type: 'paragraph', style: 'title', runs: [{ text: 'Plan' }] },
  { id: 'd', type: 'divider' },
  { id: 'q', type: 'paragraph', runs: [{ text: 'Body' }] },
];

const views: EditorView[] = [];
function viewOf(blocks: ArticleBlock[], editable = true) {
  const view = new EditorView(document.createElement('div'), {
    state: EditorState.create({ doc: blocksToDoc(blocks) }),
    editable: () => editable,
  });
  views.push(view);
  return view;
}
afterEach(() => {
  for (const v of views.splice(0)) v.destroy();
});
const textOf = (view: EditorView) =>
  docToBlocks(view.state.doc).map((b) =>
    'runs' in b ? b.runs.map((r) => r.text).join('') : b.type,
  );

describe('an empty article', () => {
  it('is only empty text blocks', () => {
    expect(writingIsEmpty(blocksToDoc(blank))).toBe(true);
    expect(writingIsEmpty(blocksToDoc(written))).toBe(false);
    expect(writingIsEmpty(blocksToDoc([...blank, { id: 'd', type: 'divider' }]))).toBe(false);
  });

  it('takes the caret in its first empty block, the title; writing with text takes none', () => {
    const doc = blocksToDoc(blank);
    expect(emptyArticleCaret(doc)?.from).toBe(1);
    expect(emptyArticleCaret(blocksToDoc(written))).toBeNull();
  });

  it('finds the first empty block, or none', () => {
    expect(firstEmptyBlockPos(blocksToDoc(blank))).toBe(1);
    // After the title "Plan" (6 positions).
    expect(firstEmptyBlockPos(blocksToDoc(written))).toBe(7);
    expect(firstEmptyBlockPos(blocksToDoc(full))).toBeNull();
  });
});

describe('where a key typed with no caret lands', () => {
  it('back at the caret of the article being worked on, collapsed', () => {
    const doc = blocksToDoc(written);
    const range = TextSelection.create(doc, 2, 4);
    const sel = typeInSelection(doc, range, true);
    expect([sel.from, sel.to]).toEqual([4, 4]);
  });

  it('elsewhere, or over a selected block, in the first empty block, else at the end', () => {
    const doc = blocksToDoc(written);
    expect(typeInSelection(doc, TextSelection.create(doc, 2), false).from).toBe(7);
    const fullDoc = blocksToDoc(full);
    const zone = NodeSelection.create(fullDoc, 6);
    expect(typeInSelection(fullDoc, zone, true).from).toBe(fullDoc.content.size - 1);
  });
});

describe('typeIntoWriting', () => {
  it('writes a sentence typed into a blank article into its title', () => {
    const view = viewOf(blank);
    // The first key puts the caret in the title; the rest follow it there, as the browser types them.
    expect(typeIntoWriting(view, 'L', false)).toBe(true);
    for (const c of 'aunch plan') typeIntoWriting(view, c, true);
    expect(textOf(view)).toEqual(['Launch plan', '']);
  });

  it('refuses writing this person may not change', () => {
    const view = viewOf(blank, false);
    expect(typeIntoWriting(view, 'L', false)).toBe(false);
    expect(textOf(view)).toEqual(['', '']);
  });

  it("runs the writing's own text input, so its input rules apply", () => {
    let seen = '';
    const view = new EditorView(document.createElement('div'), {
      state: EditorState.create({ doc: blocksToDoc(blank) }),
      handleTextInput: (_v, _from, _to, text) => {
        seen = text;
        return true;
      },
    });
    views.push(view);
    typeIntoWriting(view, '#', false);
    expect(seen).toBe('#');
    // Taken by the handler: nothing typed twice.
    expect(textOf(view)).toEqual(['', '']);
  });
});
