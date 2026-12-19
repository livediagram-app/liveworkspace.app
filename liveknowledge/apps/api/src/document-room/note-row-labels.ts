// A note on a page's words is label-less (an article-note element), so its Inbox rows read "Untitled"
// (elementDisplayLabel's fallback). The index takes its words instead (docs/specs/030-knowledgebase/page-comments.md
// "Comments on the writing"): quoted, from the saved writing only, never a draft. A detached note, its words
// deleted, keeps its label. Returns `rows` itself when no row is a note's, so a page without notes reads no more.
// The quoting is shared with livedocuments (`@liveworkspace/article/article-note-quotes`).
import {
  savedArticlesOf,
  withNoteRowQuotes,
  type CollabIndexRows,
  type Element,
} from '@liveknowledge/document';

export function withNoteQuotes(
  rows: CollabIndexRows,
  elements: readonly Element[],
  body: object | undefined,
): CollabIndexRows {
  return withNoteRowQuotes(rows, elements, () => savedArticlesOf(body));
}
