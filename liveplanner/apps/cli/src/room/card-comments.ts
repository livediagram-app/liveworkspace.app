// The card comments a plan's room stream tells `wait` and `watch` of (docs/specs/015-api/blueprints/cli.md "The room
// stream"): the ids written before the stream opened are read once, so a thread sent again for a resolve, a reaction or
// an edit is never taken for a new comment.

import type { VerbContext } from '@liveplanner/agent-verbs';
import type { CardThreadsResponse } from '@liveplanner/api-schema';
import { commentIdsOf } from './room-events';

export async function cardCommentsSeen(ctx: VerbContext, projectId: string): Promise<Set<string>> {
  const { threads } = await ctx.api
    .json<CardThreadsResponse>(`/projects/${encodeURIComponent(projectId)}/threads`)
    .catch((err: unknown) => {
      ctx.log(`card threads unread ${String(err)}`);
      return { threads: [] };
    });
  return new Set(threads.flatMap(commentIdsOf));
}
