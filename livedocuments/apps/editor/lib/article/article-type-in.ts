// Where the caret goes in an article's writing when nobody placed it (docs/specs/007-editor/article-pages.md "An empty
// article opens with the caret in its title", "A press on the blank paper" and "Letters always write", Work Tracker
// 1651): an empty article's caret starts in its first empty block, the title, and a key typed with no caret lands
// there too. Loaded with the writing (ArticleEditor's chunk); article-key-route.ts picks the article, without
// ProseMirror, for the editor's keyboard shortcuts.
import {
  TextSelection,
  type EditorState,
  type Selection,
  type Transaction,
} from 'prosemirror-state';
import { nextArticleBlockId } from '@livedocuments/document';
import { articleSchema } from './article-schema';
import type { Node as PMNode } from 'prosemirror-model';
import type { EditorView } from 'prosemirror-view';

/** Whether the writing holds nothing: every block an empty text block (a zone, a table, a divider is something). */
export function writingIsEmpty(doc: PMNode): boolean {
  let empty = true;
  doc.forEach((node) => {
    if (!node.isTextblock || node.content.size > 0) empty = false;
  });
  return empty;
}

/** The position inside the writing's first empty text block, or null when every text block has text. */
export function firstEmptyBlockPos(doc: PMNode): number | null {
  let at: number | null = null;
  doc.forEach((node, pos) => {
    if (at === null && node.isTextblock && node.content.size === 0) at = pos + 1;
  });
  return at;
}

/** Where the caret goes in an empty article (a new one, a press on its blank paper): its first empty block, the
 *  title. Null for writing that holds anything, which puts the caret where it was asked for. */
export function emptyArticleCaret(doc: PMNode): Selection | null {
  if (!writingIsEmpty(doc)) return null;
  const at = firstEmptyBlockPos(doc);
  return at === null ? null : TextSelection.create(doc, at);
}

/**
 * Where a key typed with no caret in the writing lands, as the step that puts the caret there. In the article being
 * worked on (`resume`), back at its caret, collapsed so the key never replaces text still selected or a zone; elsewhere
 * its first empty block, else a new paragraph after its last block (a fresh key never runs on into the last
 * paragraph's text, "...Ana will chair.Zebra note").
 */
export function typeInPlace(state: EditorState, resume: boolean): Transaction {
  const { doc, selection } = state;
  const tr = state.tr;
  if (resume && selection instanceof TextSelection && selection.$head.parent.isTextblock) {
    return tr.setSelection(TextSelection.create(doc, selection.head));
  }
  const at = firstEmptyBlockPos(doc);
  if (at !== null) return tr.setSelection(TextSelection.create(doc, at));
  const ids = new Set<string>();
  doc.forEach((n) => ids.add(n.attrs.id as string));
  const end = doc.content.size;
  tr.insert(end, articleSchema.nodes.paragraph.create({ id: nextArticleBlockId(ids) }));
  return tr.setSelection(TextSelection.create(tr.doc, end + 1));
}

/**
 * Puts the caret in the writing (typeInPlace) and types `text` there, through the writing's own input handling
 * so Markdown as you type and the slash menu behave as for any key. False for writing this person may not change.
 */
export function typeIntoWriting(view: EditorView, text: string, resume: boolean): boolean {
  if (!view.editable) return false;
  view.dispatch(typeInPlace(view.state, resume).scrollIntoView());
  view.focus();
  const { from, to } = view.state.selection;
  const insert = () => view.state.tr.insertText(text, from, to);
  if (!view.someProp('handleTextInput', (f) => f(view, from, to, text, insert))) {
    view.dispatch(insert());
  }
  return true;
}
