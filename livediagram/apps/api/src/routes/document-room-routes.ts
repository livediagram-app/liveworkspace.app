// /api/documents/<id>/room-ticket + /ws: joining a document's realtime room (docs/specs/015-api/api.md "Realtime model").
// Who is let in, and every header the room believes, is @liveworkspace/api-core's (routes/room-routes.ts); this binds
// it to this app's grants and room, and adds the headers only this room reads.

import { createRoomRoutes, ownerStamps } from '@liveworkspace/api-core/routes/room-routes';
import { clientRateKey } from '@liveworkspace/api-kit/client-ip';
import { isAccountIdShape } from '@livediagram/api-schema';
import { adderKeyFor } from '../adder-key';
import { noteTokenRoom, noteWorkbenchRoom } from '../auth/workbench-session';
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
import { networkTagFor } from '../vote-integrity';
import { grantCallerOf, type RouteContext } from './context';
import { resolveDocumentGrant } from './document-grant';

// A Community visitor never joins the author's room (docs/specs/025-community/community.md): no presence, no
// cursors on the author's board, no live stream. A link visitor's code is checked against the canvas's post.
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
  adderKeyFor,
  isAccount: isAccountIdShape,
  stamps: async ({ itemId, request, claims, person, cap }) => ({
    // Whether this session is the document's OWNER (docs/specs/012-collaboration/facilitator.md): the facilitator
    // baton needs it so the owner can always take the session back. A bit, never an id.
    'X-Verified-Owner':
      !cap && person !== null && !!claims.owner && person === claims.owner ? '1' : '0',
    // A view-only ticket's socket (the MCP view's) watches: the room counts it apart from the people.
    'X-Verified-View-Only': cap ? '1' : '0',
    // The caller's network, hashed with the canvas id (docs/specs/012-collaboration/vote-integrity.md): what caps
    // a poll's answers from one network.
    'X-Verified-Network': await networkTagFor(itemId, clientRateKey(request)),
    ...ownerStamps(claims, { owner: 'X-Verified-Item-Owner', team: 'X-Verified-Item-Team' }),
  }),
  noteTokenRoom,
  noteWorkbenchRoom,
  putAwayAnswers: PUT_AWAY_ANSWERS,
  responses: { json, badRequest, forbidden, notFound, trashed: documentTrashed },
});
