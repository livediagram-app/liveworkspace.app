import type { CommentListStatus, DocumentCommentThread } from '@livedocuments/api-schema';
import type { CommentThread, Element, Tab } from '@livedocuments/document';
import { buildViewModel, commentHosts } from '@livedocuments/document-views';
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

// One tab's threads as the document listing serves them.
export const threadsOfTab = (
  tab: Tab & { name: string },
  status: CommentListStatus,
  viewerId: string | null,
): DocumentCommentThread[] => comments.threadsOfTab(tab, status, viewerId, () => ({}));
