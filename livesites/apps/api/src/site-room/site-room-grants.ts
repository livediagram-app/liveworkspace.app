// A session's grant on the room (site-room.ts): its door, admitting a socket, asking for a fresh grant before the
// old one lapses, closing the lapsed, and taking a renewal. The room's side is @liveworkspace/api-kit's
// (room/sessions/grants.ts, door.ts); this binds it to the site's room.
import * as grants from '@liveworkspace/index-app/room/sessions/grants';
import { openRoomDoor } from '@liveworkspace/index-app/room/sessions/door';
import { admitSocket } from '@liveworkspace/index-app/room/sessions/sockets';
import { indexService } from '../index-service';
import {
  ROOM_FULL_CLOSE,
  ROOM_FULL_REASON,
  roomIsFull,
  type AccessLevel,
} from '@livesites/api-schema';
import { answerInternal } from '../room-internal';
import { newSessionAttachment, verifiedSessionOf } from '../room-session';
import type { SiteRoom } from './site-room';
import { SITE_TRASHED } from './site-room-presence';

// The room's own doors: its internal endpoints (room-internal.ts) and the WebSocket upgrade.
export function roomFetch(
  room: SiteRoom,
  input: Request | string,
  init?: RequestInit,
): Promise<Response> {
  return openRoomDoor(
    {
      internal: (request, url) => answerInternal(room.internal, request, url),
      verified: verifiedSessionOf,
      linkChanges: room.linkChanges,
      accept: (server, v) =>
        room.acceptSession(
          server,
          v.verifiedRole,
          v.tabScope,
          v.shareCode,
          v.personTag,
          v.workbenchPairing,
          v.adderKey,
          v.siteId,
          v.grantExp ?? null,
          v.collabKey ?? null,
          v.reactionPerson ?? null,
          v.apiToken ?? null,
          v.account === true,
        ),
      join: async (v) => {
        if (!v.siteId) return;
        room.bindSite(v.siteId);
        if (v.head) await room.takeHead(v.head);
      },
      armAlarm: () => room.armAlarm(),
    },
    input,
    init,
  );
}

// A session's fresh grant (the `grant` frame), checked against the site it joined.
export function renewGrant(room: SiteRoom, ws: WebSocket, ticket: unknown): Promise<void> {
  return grants.renewGrant(room, ws, ticket, {
    service: indexService,
    env: room.roomEnv,
    itemOf: (session) => session.siteId,
    takeHead: (claims) => room.takeHead(claims),
    armAlarm: () => room.armAlarm(),
    trashed: SITE_TRASHED,
  });
}

// Admit one server-side socket into the room, unless it is full: pin its
// hibernation-proof session (attachment) and hand it to the runtime. Split out of fetch so tests can drive sessions
// without constructing WebSocketPair.
export function acceptSession(
  room: SiteRoom,
  ws: WebSocket,
  verifiedRole?: AccessLevel,
  tabScope: string | null = null,
  shareCode: string | null = null,
  personTag: string | null = null,
  workbenchPairing: string | null = null,
  adderKey: string | null = null,
  siteId: string | null = null,
  grantExp: number | null = null,
  // The session's collab key (X-Verified-Collab-Key, docs/specs/013-workspace/share-roles.md "The collab key"):
  // none mints one for this socket.
  collabKey: string | null = null,
  // The person stamped on its reactions (X-Verified-Reaction-Person,
  // docs/specs/012-collaboration/comment-reactions.md).
  reactionPerson: string | null = null,
  // The API token whose ticket opened it (X-Verified-Api-Token, public-api-and-tokens.md "Revoking a token"):
  // revoking the token closes it.
  apiToken: string | null = null,
  // A signed-in account's session (room-session.ts `account`): it may show a Google picture and see others'.
  account = false,
): void {
  // The room's size (docs/specs/015-api/api.md "Room size"): past ROOM_MAX_CONNECTIONS the socket is accepted
  // only to be closed with ROOM_FULL_CLOSE, which a browser can read where a refused upgrade says nothing. A
  // plain accept, not the hibernation one: the socket never joins, so the room never hears from it again.
  const connections = room.state.getWebSockets().length;
  if (roomIsFull(connections)) {
    console.info('[room] full', { connections });
    ws.accept();
    ws.close(ROOM_FULL_CLOSE, ROOM_FULL_REASON);
    return;
  }
  admitSocket(
    room,
    ws,
    newSessionAttachment(
      {
        verifiedRole,
        collabKey,
        reactionPerson,
        apiToken,
        account,
        tabScope,
        shareCode,
        personTag,
        workbenchPairing,
        adderKey,
        siteId,
        grantExp,
      },
      crypto.randomUUID(),
    ),
  );
}

/** What a session is admitted with, after its room and socket. */
export type SessionArgs =
  Parameters<typeof acceptSession> extends [SiteRoom, WebSocket, ...infer Rest] ? Rest : never;
