// The card comments a plan's room stream tells `wait` and `watch` of (docs/specs/015-api/blueprints/cli.md "The room
// stream"): the ids written before the stream opened are read once, so a thread sent again for a resolve, a reaction or
// an edit is never taken for a new comment.

import { threadLinesNow, type VerbContext } from '@liveplanner/agent-verbs';
import type { CardThreadsResponse } from '@liveplanner/api-schema';
import { cardEventLines, commentIdsOf, newCardComments, type CardEvent } from './room-events';

async function cardCommentsSeen(ctx: VerbContext, projectId: string): Promise<Set<string>> {
  const { threads } = await ctx.api
    .json<CardThreadsResponse>(`/projects/${encodeURIComponent(projectId)}/threads`)
    .catch((err: unknown) => {
      ctx.log(`card threads unread ${String(err)}`);
      return { threads: [] };
    });
  return new Set(threads.flatMap(commentIdsOf));
}

// The card comments each op brings; what was there before is only read by a command that listens for comments.
export async function readCardComments(ctx: VerbContext, projectId: string, comments: boolean) {
  const seen = comments ? await cardCommentsSeen(ctx, projectId) : new Set<string>();
  return (op: unknown) => newCardComments(op, seen);
}

// What a wait that ended on a card's event prints: a comment's thread as it stands now, or the event's own line.
export async function ownAnswer(
  ctx: VerbContext,
  project: { id: string },
  event: CardEvent,
): Promise<string[]> {
  const thread =
    event.kind === 'card-comment'
      ? await threadLinesNow(ctx.api, project.id, event.threadId)
      : null;
  return thread ?? cardEventLines(event);
}
