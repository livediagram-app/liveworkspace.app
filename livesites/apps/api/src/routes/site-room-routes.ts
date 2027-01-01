// /api/sites/<id>/room-ticket + /ws: joining a site's realtime room (docs/specs/015-api/api.md "Realtime model").
// Who is let in, and every header the room believes, is @liveworkspace/api-core's (routes/room-routes.ts); this binds
// it to this app's grants and room, and adds the headers only this room reads.

import { createRoomRoutes, ownerStamps } from '@liveworkspace/api-core/routes/room-routes';
import { adderKeyFor } from '../adder-key';
import { noteTokenRoom, noteWorkbenchRoom } from '../auth/workbench-session';
import { isAccountOwner } from '../accounts/client';
import { siteRoom } from '../site-client';
import { indexService } from '../index-service';
import { badRequest, siteTrashed, forbidden, json, notFound, PUT_AWAY_ANSWERS } from '../responses';
import type { Env } from '../types';
import { grantCallerOf, type RouteContext } from './context';
import { resolveSiteGrant } from './site-grant';

// A Community visitor never joins the author's room (docs/specs/025-community/community.md "Viewing a post's
// design"): no presence, no cursors, no live stream. A link visitor's code is checked against the site's post.
async function isCommunityCode(env: Env, siteId: string, code: string | null): Promise<boolean> {
  if (!code) return false;
  const post = await siteRoom(env, siteId).community();
  return post !== null && post.code === code;
}

// Null when the request isn't a room route.
export const handleSiteRoomRoutes = createRoomRoutes<RouteContext>({
  itemHeader: 'X-Verified-Design',
  indexService,
  resolveGrant: resolveSiteGrant,
  grantCallerOf,
  room: siteRoom,
  join: (env, siteId, request) =>
    env.SITE_ROOM.get(env.SITE_ROOM.idFromName(siteId)).fetch(request),
  isCommunityCode,
  communityCodeOf: ({ shareCode }) => shareCode,
  refusesSiteLink: false,
  workbenchOf: (ctx) => ctx.workbench ?? null,
  capsTickets: true,
  adderKeyFor,
  isAccount: isAccountOwner,
  stamps: async ({ claims }) =>
    ownerStamps(claims, { owner: 'X-Verified-Owner', team: 'X-Verified-Team' }),
  noteTokenRoom,
  noteWorkbenchRoom,
  putAwayAnswers: PUT_AWAY_ANSWERS,
  responses: { json, badRequest, forbidden, notFound, trashed: siteTrashed },
});
