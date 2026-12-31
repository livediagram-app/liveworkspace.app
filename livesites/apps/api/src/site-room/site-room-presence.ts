// Who is in the room (site-room.ts): the roster frames, agent presence, a session leaving, the live sessions and the
// people a phone notification skips, and the multiplayer count. The room's side is @liveworkspace/api-kit's
// (room/sessions/presence.ts); this binds it to the site's room.
import { SITE_TRASHED_CLOSE, levelAtLeast, parseStoredLevel } from '@livesites/api-schema';
import * as presence from '@liveworkspace/index-app/room/sessions/presence';
import type { FrameRules, TrashedClose } from '@liveworkspace/index-app/room/sessions/sockets';
import { opForScope } from '../room-scope';
import { type LiveSession } from '@liveworkspace/api-core/room-selections';
import { reportServerEvent } from '../server-telemetry';
import type { SiteRoom } from './site-room';

// Every hello'd session with a live socket, by presence id: what the selection store answers against. Only someone
// who may change the content holds what they select: never a Viewer.
export function liveSessions(room: SiteRoom): Map<string, LiveSession> {
  return presence.liveSessions(room, (_session, p) => ({
    holds: levelAtLeast(parseStoredLevel(p.role), 'participate'),
  }));
}

// Count the room's multiplayer session once (docs/specs/017-telemetry/telemetry.md).
export function noteMultiplayer(room: SiteRoom): void {
  const env = room.roomEnv;
  presence.noteMultiplayer(
    room,
    env ? () => reportServerEvent(env, 'Document', 'Used', 'Multiplayer') : null,
  );
}

// A tab-scoped session sees its own tab only (docs/specs/013-workspace/tab-scoped-share-links.md).
export const FRAME_RULES: FrameRules = { opForScope };

// A site's own trashed op and close (every other room takes sockets.ts's default).
export const SITE_TRASHED: TrashedClose = { kind: 'site-trashed', code: SITE_TRASHED_CLOSE };
