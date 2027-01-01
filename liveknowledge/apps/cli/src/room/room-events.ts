// What a room op means to `wait` and `watch` (docs/specs/015-api/blueprints/cli.md "The room stream", CLI33):
// @liveworkspace/cli-kit's, with a page's own comments.

import { isRecord } from '@liveknowledge/document';
import { quoted } from '@liveworkspace/cli-kit/item/item';
import { createRoomEvents, str, type Op } from '@liveworkspace/cli-kit/item/room-events';
import { oneLine } from '@liveworkspace/cli-kit/one-line';

// A comment on a page rather than on one of its elements.
export type PageComment = {
  kind: 'page-comment';
  tabId: string;
  commentId: string;
  authorName: string;
  text: string;
};

// A page thread as one change left it. Its last activity is a new comment when the newest one was written at that very
// moment; an edit, a resolve, a reopen and a delete each move the thread on past it, and are neither.
function pageCommentEvent(op: Op, tabId: string): PageComment[] {
  const thread = isRecord(op.thread) ? op.thread : {};
  const newest: unknown = Array.isArray(thread.comments) ? thread.comments.at(-1) : null;
  if (!isRecord(newest) || newest.createdAt !== thread.updatedAt) return [];
  const commentId = str(newest, 'id');
  if (commentId === null) return [];
  return [
    {
      kind: 'page-comment',
      tabId,
      commentId,
      authorName: str(newest, 'authorName') ?? 'someone',
      text: str(newest, 'text') ?? '',
    },
  ];
}

// A page's new comment, in one line.
export const pageCommentLine = (event: PageComment, page: string): string =>
  `comment on page ${quoted(page)} by ${oneLine(event.authorName)}: ${quoted(event.text)}`;

export const EVENTS = createRoomEvents<'document', PageComment>({
  noun: 'document',
  elementOps: [],
  // An article's writing: its tab changed.
  tabOps: ['article'],
  ownEvents: (kind, op) => {
    const tabId = kind === 'page-thread' ? str(op, 'tabId') : null;
    return tabId === null ? null : pageCommentEvent(op, tabId);
  },
  ownComments: ['page-comment'],
  ownLines: (event, names) => [pageCommentLine(event, names.tabName(event.tabId))],
});
