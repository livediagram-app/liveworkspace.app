// /api/documents/<id>/room-ticket + /ws: joining a document's realtime room (docs/specs/015-api/api.md "Realtime model").
// Who is let in, and every header the room believes, is @liveworkspace/api-core's (routes/room-routes.ts); this binds
// it to this app's grants and room, and adds the headers only this room reads.

import { createRoomRoutes, ownerStamps } from '@liveworkspace/api-core/routes/room-routes';
import { personTagFor } from '@liveworkspace/api-kit/person-tag';
import { linkCodeOf } from '@liveworkspace/index-app';
import { isAccountIdShape, type RoomNameResponse } from '@livehuddle/api-schema';
import { adderKeyFor } from '../adder-key';
import { noteTokenRoom } from '../auth/token-rooms';
import { documentRoom } from '../document-client';
import { typedPresenceName } from '../document-room-rules';
import { indexService } from '../index-service';
import { getParticipant } from '../liveworkspace/profiles';
import {
  badRequest,
  documentTrashed,
  forbidden,
  json,
  notFound,
  PUT_AWAY_ANSWERS,
} from '../responses';
import { relayPresenceName } from '../room-client';
import { PRESENCE_NAME_HEADER, presenceNameHeader } from '../room-session';
import { isCommunityCode } from './community-link';
import { grantCallerOf, type RouteContext } from './context';
import { resolveDocumentGrant } from './document-grant';

const handleJoining = createRoomRoutes<RouteContext>({
  itemHeader: 'X-Verified-Document',
  indexService,
  resolveGrant: resolveDocumentGrant,
  grantCallerOf,
  room: documentRoom,
  join: (env, documentId, request) =>
    env.DOCUMENT_ROOM.get(env.DOCUMENT_ROOM.idFromName(documentId)).fetch(request),
  isCommunityCode,
  communityCodeOf: ({ shareCode }) => shareCode,
  refusesSiteLink: false,
  // This app opens in no workbench, and its tickets carry no cap.
  workbenchOf: () => null,
  capsTickets: false,
  adderKeyFor,
  isAccount: isAccountIdShape,
  stamps: async ({ env, claims, person }) => ({
    // Whether this session is the canvas's OWNER (docs/specs/012-collaboration/facilitator.md): the facilitator
    // baton needs it so the owner can always take the session back. A bit, never an id.
    'X-Verified-Owner': person !== null && !!claims.owner && person === claims.owner ? '1' : '0',
    // The person's presence name, their profile's (docs/specs/014-identity/auth-and-guest-access.md "Presence names"):
    // the room never takes the name a hello claims. Remembered per isolate for a minute.
    [PRESENCE_NAME_HEADER]: presenceNameHeader(
      typedPresenceName((person ? await getParticipant(env, person) : null)?.name),
    ),
    ...ownerStamps(claims, { owner: 'X-Verified-Item-Owner', team: 'X-Verified-Item-Team' }),
  }),
  noteTokenRoom,
  noteWorkbenchRoom: async () => undefined,
  putAwayAnswers: PUT_AWAY_ANSWERS,
  responses: { json, badRequest, forbidden, notFound, trashed: documentTrashed },
});

// Null when the request isn't a room route.
export async function handleDocumentRoomRoutes(ctx: RouteContext): Promise<Response | null> {
  const { request, env, segments } = ctx;
  // POST /api/documents/<id>/room-name: the caller renamed themselves (docs/specs/014-identity/auth-and-guest-access.md
  // "Presence names"). The room shows the name their profile holds now, read fresh from liveworkspace and never taken
  // from the request, on every session of theirs in this canvas's room. Any level may: a Viewer's name shows too. A
  // link visitor has no profile; their editor names itself over the socket (`visitor-name`).
  if (segments.length === 4 && segments[3] === 'room-name' && request.method === 'POST') {
    const id = segments[2]!;
    const grant = await resolveDocumentGrant(ctx, id);
    if (grant instanceof Response) return grant;
    if (!grant) return notFound();
    if (grant.trashed) return documentTrashed();
    if (await isCommunityCode(env, id, grant.shareCode)) return forbidden('community_link');
    const person = linkCodeOf(grant.sub) ? null : grant.sub;
    const name = person
      ? typedPresenceName((await getParticipant(env, person, { fresh: true }))?.name)
      : null;
    if (!person || !name) {
      console.info('[presence-name] no_profile', { person: person !== null });
      return json({ name: null } satisfies RoomNameResponse);
    }
    const renamed = await relayPresenceName(env, id, await personTagFor(id, person), name);
    if (renamed === null) console.warn('[presence-name] room_unavailable');
    return json({ name } satisfies RoomNameResponse);
  }
  return handleJoining(ctx);
}
