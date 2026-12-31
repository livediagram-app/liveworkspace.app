import type { CommentListStatus, DesignCommentThread } from '@livedesign/api-schema';
import type { CommentThread, Element, Tab } from '@livedesign/design';
import { buildViewModel, commentHosts } from '@livedesign/design-views';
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

// One tab's threads as the design listing serves them.
export const threadsOfTab = (
  tab: Tab & { name: string },
  status: CommentListStatus,
  viewerId: string | null,
): DesignCommentThread[] => comments.threadsOfTab(tab, status, viewerId, () => ({}));
