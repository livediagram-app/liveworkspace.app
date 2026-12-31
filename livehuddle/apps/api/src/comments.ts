import type { CommentListStatus, DocumentCommentThread } from '@livehuddle/api-schema';
import type { Element, Tab } from '@livehuddle/document';
import { buildViewModel, commentHosts } from '@livehuddle/document-views';
import { createItemComments, ownThread } from '@liveworkspace/api-core/comments';

// The comments this app's elements hold (@liveworkspace/api-core/comments).
const comments = createItemComments<Element, Tab>({
  places: ownThread(),
  keepsEmptyProfile: true,
  announces: () => true,
  hostsOf: (tab) => commentHosts(buildViewModel(tab)),
});

export const {
  elementsForReader,
  rewriteCommentAuthors,
  redactCommentAuthorIds,
  redactTabDataAuthors,
} = comments;

// One tab's threads as the document listing serves them.
export const threadsOfTab = (
  tab: Tab & { name: string },
  status: CommentListStatus,
  viewerId: string | null,
): DocumentCommentThread[] => comments.threadsOfTab(tab, status, viewerId, () => ({}));
