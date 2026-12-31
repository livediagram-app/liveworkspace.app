import type {
  CommentListStatus,
  CommentThreadAnchor,
  DocumentCommentThread,
} from '@liveknowledge/api-schema';
import {
  articleNoteIds,
  articlesOf,
  noteAnchorTexts,
  savedArticlesOf,
  type CommentThread,
  type Element,
  type Tab,
} from '@liveknowledge/document';
import { buildViewModel, commentHosts } from '@liveknowledge/document-views';
import { createItemComments, ownThread } from '@liveworkspace/api-core/comments';

export { UNKNOWN_AUTHOR_COLOR, UNKNOWN_AUTHOR_NAME } from '@liveworkspace/api-core/comments';

// An element's comment thread, when it has one.
export function commentThreadOf(el: Element): CommentThread | undefined {
  return (el as { commentThread?: CommentThread }).commentThread;
}

// The comments this app's elements hold (@liveworkspace/api-core/comments).
const comments = createItemComments<Element, Tab>({
  places: ownThread(),
  keepsEmptyProfile: false,
  announces: () => true,
  hostsOf: (tab) => commentHosts(buildViewModel(tab)),
});

export const rewriteCommentAuthors = comments.rewriteCommentAuthors;
export const redactCommentAuthorIds = comments.redactCommentAuthorIds;
export const elementsForReader = comments.elementsForReader;
export const redactTabDataAuthors = comments.redactTabDataAuthors;
export const removeComment = comments.removeComment;
export const findCommentHost = comments.findCommentHost;
export const newCommentsBy = comments.newCommentsBy;

// One tab's threads as the document listing serves them, a margin note's with the words it is on.
export function threadsOfTab(
  tab: Tab & { name: string },
  status: CommentListStatus,
  viewerId: string | null,
): DocumentCommentThread[] {
  // A margin note's words, from the saved writing only: a draft is never read out (page-comments.md "Agents").
  let quotes: Map<string, string> | null = null;
  let marked: Set<string> | null = null;
  const anchorOf = (el: { id: string; type: string }): CommentThreadAnchor | null => {
    if (el.type !== 'article-note') return null;
    quotes ??= noteAnchorTexts(savedArticlesOf(tab));
    const text = quotes.get(el.id);
    if (text !== undefined) return { text };
    marked ??= articleNoteIds(articlesOf(tab));
    // Its words only in a draft: on the page as it is saved, it is on nothing a reader can see yet.
    return marked.has(el.id) ? null : { detached: true };
  };
  return comments.threadsOfTab(tab, status, viewerId, (el) => {
    const anchor = anchorOf(el);
    return anchor ? { anchor } : {};
  });
}
