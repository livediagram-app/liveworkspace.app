// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { EditorState, NodeSelection, TextSelection, type Selection } from 'prosemirror-state';
import { EditorView } from 'prosemirror-view';
import type { ArticleBlock } from '@livedocuments/document';
import { blocksToDoc, docToBlocks } from './article-convert';
import {
  emptyArticleCaret,
  firstEmptyBlockPos,
  typeInPlace,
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
  const stateOf = (
    blocks: ArticleBlock[],
    at?: (doc: ReturnType<typeof blocksToDoc>) => Selection,
  ) => {
    const doc = blocksToDoc(blocks);
    return EditorState.create({ doc, ...(at ? { selection: at(doc) } : {}) });
  };

  it('back at the caret of the article being worked on, collapsed', () => {
    const tr = typeInPlace(
      stateOf(written, (d) => TextSelection.create(d, 2, 4)),
      true,
    );
    expect([tr.selection.from, tr.selection.to]).toEqual([4, 4]);
    expect(tr.docChanged).toBe(false);
  });

  it('elsewhere in the first empty block', () => {
    const tr = typeInPlace(
      stateOf(written, (d) => TextSelection.create(d, 2)),
      false,
    );
    expect(tr.selection.from).toBe(7);
    expect(tr.docChanged).toBe(false);
  });

  it('with no empty block, in a new paragraph after the last, never run on into its text', () => {
    const state = stateOf(full, (d) => NodeSelection.create(d, 6));
    // Over a selected block, resuming starts fresh too.
    const tr = typeInPlace(state, true);
    const blocks = docToBlocks(tr.doc);
    expect(blocks).toHaveLength(full.length + 1);
    const added = blocks[blocks.length - 1]!;
    expect(added).toMatchObject({ type: 'paragraph', runs: [] });
    expect(new Set(blocks.map((b) => b.id)).size).toBe(blocks.length);
    expect(tr.selection.$head.parent.attrs.id).toBe(added.id);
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

  it('types a note into an article with no empty block as a paragraph of its own', () => {
    const view = viewOf(full);
    typeIntoWriting(view, 'Z', false);
    for (const c of 'ebra note') typeIntoWriting(view, c, true);
    expect(textOf(view)).toEqual(['Plan', 'divider', 'Body', 'Zebra note']);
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
