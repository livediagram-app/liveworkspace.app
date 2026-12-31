import type { CommentListStatus, DocumentCommentThread } from '@livediagram/api-schema';
import type { Element, Tab } from '@livediagram/document';
import { buildViewModel, commentHosts } from '@livediagram/document-views';
import { createItemComments, ownThread } from '@liveworkspace/api-core/comments';

// The comments this app's elements hold (@liveworkspace/api-core/comments).
const comments = createItemComments<Element, Tab>({
  places: ownThread(),
  keepsEmptyProfile: true,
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
