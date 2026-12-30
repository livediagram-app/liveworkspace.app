// @vitest-environment jsdom
// docs/specs/007-editor/article-pages.md "Blocks": an alignment a later release adds goes through this one untouched.
import { DOMParser as PMDOMParser, DOMSerializer } from 'prosemirror-model';
import { EditorState, TextSelection } from 'prosemirror-state';
import { describe, expect, it } from 'vitest';
import {
  applyArticleOps,
  diffArticleFlow,
  newArticleFlow,
  parseArticleOps,
  type ArticleBlock,
} from '@livedocuments/document';
import { docxBody } from '@liveworkspace/document-editor/lib/office-export/docx-body';
import { docxLook } from '@/lib/office-export/docx-build';
import { setAlign } from './article-block-commands';
import { blocksToDoc, docToBlocks } from './article-convert';
import { articleSchema } from './article-schema';
import { selectionStateOf } from './article-selection-state';

const blocks: ArticleBlock[] = [
  { id: 'a', type: 'paragraph', align: 'line-left', runs: [{ text: 'שלום' }] },
  { id: 'b', type: 'list', list: 'bullet', align: 'line-left', runs: [{ text: 'Hello' }] },
];

describe('an alignment this release does not know', () => {
  it('survives the editor and typing in its block', () => {
    const doc = blocksToDoc(blocks);
    expect(docToBlocks(doc)).toEqual(blocks);
    const state = EditorState.create({ doc });
    const typed = state.apply(state.tr.insertText('!', 5));
    expect(docToBlocks(typed.doc)[0]).toMatchObject({
      align: 'line-left',
      runs: [{ text: 'שלום!' }],
    });
  });

  it('survives a copy and paste, while a style from elsewhere is one of the four', () => {
    const div = document.createElement('div');
    div.append(
      DOMSerializer.fromSchema(articleSchema).serializeFragment(blocksToDoc(blocks).content),
    );
    div.insertAdjacentHTML(
      'beforeend',
      '<p style="text-align: start">x</p><p style="text-align: center">y</p>',
    );
    const pasted = PMDOMParser.fromSchema(articleSchema).parse(div);
    expect(pasted.content.content.map((n) => n.attrs.align as string)).toEqual([
      'line-left',
      'line-left',
      'left',
      'center',
    ]);
  });

  it('survives the ops a peer is sent', () => {
    const before = newArticleFlow();
    const after = { ...before, blocks };
    const ops = parseArticleOps(JSON.parse(JSON.stringify(diffArticleFlow(before, after))));
    expect(applyArticleOps(before, ops!).blocks).toEqual(blocks);
  });

  it('shows and exports as the block’s start, and gives way to one that is picked', () => {
    let state = EditorState.create({ doc: blocksToDoc(blocks) });
    state = state.apply(state.tr.setSelection(TextSelection.create(state.doc, 2)));
    expect(selectionStateOf(state).align).toBe('right');
    setAlign('center')(state, (tr) => (state = state.apply(tr)));
    expect(docToBlocks(state.doc)[0]).toMatchObject({ align: 'center' });
    const { xml } = docxBody(blocks as Parameters<typeof docxBody>[0], docxLook({}, '#d97706'), 1);
    expect(xml).not.toContain('<w:jc');
  });
});
