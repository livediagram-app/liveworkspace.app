// /api/projects/<id>/room-ticket + /ws: joining a project's realtime room (docs/specs/015-api/api.md "Realtime model").
// Who is let in, and every header the room believes, is @liveworkspace/api-core's (routes/room-routes.ts); this binds
// it to this app's grants and room, and adds the headers only this room reads.

import { createRoomRoutes, ownerStamps } from '@liveworkspace/api-core/routes/room-routes';
import { isAccountId } from '@liveworkspace/auth-client';
import { adderKeyFor } from '../adder-key';
import { noteTokenRoom, noteWorkbenchRoom } from '../auth/workbench-session';
import { planRoom } from '../plan-client';
import { indexService } from '../index-service';
import {
  badRequest,
  projectTrashed,
  forbidden,
  json,
  notFound,
  PUT_AWAY_ANSWERS,
} from '../responses';
import type { Env } from '../types';
import { grantCallerOf, type RouteContext } from './context';
import { resolvePlanGrant } from './plan-grant';

// A Community visitor never joins the author's room (docs/specs/025-community/community.md "Viewing a post's
// plan"): no presence, no cursors, no live stream. The code the access came through is checked against the plan's
// post.
async function isCommunityCode(env: Env, planId: string, code: string | null): Promise<boolean> {
  if (!code) return false;
  const post = await planRoom(env, planId).community();
  return post !== null && post.code === code;
}

// Null when the request isn't a room route.
export const handleProjectRoomRoutes = createRoomRoutes<RouteContext>({
  itemHeader: 'X-Verified-Project',
  indexService,
  resolveGrant: resolvePlanGrant,
  grantCallerOf,
  room: planRoom,
  join: (env, projectId, request) =>
    env.PLAN_ROOM.get(env.PLAN_ROOM.idFromName(projectId)).fetch(request),
  isCommunityCode,
  // The grant's whole `link` claim, so a code longer than the room's header holds is still compared whole.
  communityCodeOf: ({ link, linkCode }) => link ?? linkCode,
  refusesSiteLink: true,
  workbenchOf: (ctx) => ctx.workbench ?? null,
  capsTickets: true,
  adderKeyFor,
  isAccount: isAccountId,
  stamps: async ({ claims }) =>
    ownerStamps(claims, { owner: 'X-Verified-Owner', team: 'X-Verified-Team' }),
  noteTokenRoom,
  noteWorkbenchRoom,
  putAwayAnswers: PUT_AWAY_ANSWERS,
  responses: { json, badRequest, forbidden, notFound, trashed: projectTrashed },
});
