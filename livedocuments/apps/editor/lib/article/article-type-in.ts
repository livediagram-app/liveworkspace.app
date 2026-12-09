// Where the caret goes in an article's writing when nobody placed it (docs/specs/007-editor/article-pages.md "An empty
// article opens with the caret in its title", "A press on the blank paper" and "Letters always write", Work Tracker
// 1651): an empty article's caret starts in its first empty block, the title, and a key typed with no caret lands
// there too. Loaded with the writing (ArticleEditor's chunk); article-key-route.ts picks the article, without
// ProseMirror, for the editor's keyboard shortcuts.
import { Selection, TextSelection } from 'prosemirror-state';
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
 * Where a key typed with no caret in the writing lands. In the article being worked on (`resume`), back at its caret,
 * collapsed so the key never replaces text still selected or a zone; elsewhere its first empty block, else the end
 * of its writing.
 */
export function typeInSelection(doc: PMNode, current: Selection, resume: boolean): Selection {
  if (resume && current instanceof TextSelection && current.$head.parent.isTextblock) {
    return TextSelection.create(doc, current.head);
  }
  const at = firstEmptyBlockPos(doc);
  return at === null ? Selection.atEnd(doc) : TextSelection.create(doc, at);
}

/**
 * Puts the caret in the writing (typeInSelection) and types `text` there, through the writing's own input handling
 * so Markdown as you type and the slash menu behave as for any key. False for writing this person may not change.
 */
export function typeIntoWriting(view: EditorView, text: string, resume: boolean): boolean {
  if (!view.editable) return false;
  const sel = typeInSelection(view.state.doc, view.state.selection, resume);
  view.dispatch(view.state.tr.setSelection(sel).scrollIntoView());
  view.focus();
  const { from, to } = view.state.selection;
  const insert = () => view.state.tr.insertText(text, from, to);
  if (!view.someProp('handleTextInput', (f) => f(view, from, to, text, insert))) {
    view.dispatch(insert());
  }
  return true;
}
