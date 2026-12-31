// The shared comment threads (docs/specs/008-canvas/canvas-and-palette.md), and what only this editor asks of one.
import { createLiveTabGraft, type CommentThread } from '@liveworkspace/design-model/comments';

export * from '@liveworkspace/design-model/comments';

export const graftLiveTabState = createLiveTabGraft();

// Count of comments shown on the badge. Resolved threads return 0 so the
// badge hides — the comments still exist and reappear on unresolve.
export function activeCommentCount(thread: CommentThread | undefined): number {
  if (!thread || thread.resolved) return 0;
  return thread.comments.length;
}
