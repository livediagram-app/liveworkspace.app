// /api/documents/<id>/room-ticket + /ws: joining a document's realtime room (docs/specs/015-api/api.md "Realtime model").
// Who is let in, and every header the room believes, is @liveworkspace/api-core's (routes/room-routes.ts); this binds
// it to liveknowledge's grants and room, and adds the headers only this room reads.

import { createRoomRoutes, ownerStamps } from '@liveworkspace/api-core/routes/room-routes';
import { noteTokenRoom, noteWorkbenchRoom } from '../auth/workbench-session';
import { isAccountOwner } from '../person/owner';
import { documentRoom } from '../document-client';
import { indexService } from '../index-service';
import {
  badRequest,
  documentTrashed,
  forbidden,
  json,
  notFound,
  PUT_AWAY_ANSWERS,
} from '../responses';
import type { Env } from '../types';
import { grantCallerOf, type RouteContext } from './context';
import { resolveDocumentGrant } from './document-grant';

// A Community visitor never joins the author's room (docs/specs/025-community/community.md "Viewing a post's
// document"): no presence, no cursors, no live stream. A link visitor's code is checked against the document's post.
async function isCommunityCode(
  env: Env,
  documentId: string,
  code: string | null,
): Promise<boolean> {
  if (!code) return false;
  const post = await documentRoom(env, documentId).community();
  return post !== null && post.code === code;
}

// Null when the request isn't a room route.
export const handleDocumentRoomRoutes = createRoomRoutes<RouteContext>({
  itemHeader: 'X-Verified-Document',
  indexService,
  resolveGrant: resolveDocumentGrant,
  grantCallerOf,
  room: documentRoom,
  join: (env, documentId, request) =>
    env.DOCUMENT_ROOM.get(env.DOCUMENT_ROOM.idFromName(documentId)).fetch(request),
  isCommunityCode,
  communityCodeOf: ({ shareCode }) => shareCode,
  refusesSiteLink: true,
  workbenchOf: (ctx) => ctx.workbench ?? null,
  capsTickets: true,
  adderKeyFor: null,
  isAccount: isAccountOwner,
  stamps: async ({ claims }) =>
    ownerStamps(claims, { owner: 'X-Verified-Owner', team: 'X-Verified-Team' }),
  noteTokenRoom,
  noteWorkbenchRoom,
  putAwayAnswers: PUT_AWAY_ANSWERS,
  responses: { json, badRequest, forbidden, notFound, trashed: documentTrashed },
});
