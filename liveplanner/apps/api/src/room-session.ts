// One session's state in the project's room (docs/specs/015-api/api.md, Realtime model): what every room pins on a
// socket at the upgrade is @liveworkspace/api-core's (room-session.ts); this adds what only this room reads.

import {
  type BaseAttachment,
  type BaseVerifiedSession,
  MAX_ITEM_ID_LEN,
  MAX_PAIRING_ID_LEN,
  clamped,
  createRoomSession,
} from '@liveworkspace/api-core/room-session';
import { ADDER_KEY_LENGTH } from '@liveplanner/project';
import type { ParticipantPresence } from './types';

/** What only this room pins on a session. */
type OwnFacts = {
  // The scoped tab already held a board or plan view when the session joined, as the room read it then, so its ops
  // may carry one (room-scope.ts); otherwise they may not add one.
  tabShowsAll?: boolean;
  // The workbench pairing that opened this session (docs/specs/013-workspace/workbench-embeds.md), from
  // X-Verified-Workbench-Pairing, so unpairing or revoking its token closes exactly its sockets.
  workbenchPairing?: string | null;
  // A Participant's adder key, from X-Verified-Adder (docs/specs/013-workspace/share-roles.md "Integrity"): what the
  // room stamps on the stickies and text it adds. 32 hex characters.
  adderKey?: string | null;
  // The project this room serves, from X-Verified-Project, so a Participant's write knows its row. The room is named
  // after it, so every session carries the same value.
  projectId?: string | null;
};

export type SessionAttachment = BaseAttachment<ParticipantPresence> & OwnFacts;

/** What only this room reads off an upgrade. */
type OwnVerified = {
  tabShowsAll?: boolean;
  workbenchPairing: string | null;
  adderKey: string | null;
  projectId: string | null;
};

const session = createRoomSession<ParticipantPresence>()<OwnVerified, OwnFacts>({
  head: { owner: 'X-Verified-Owner', team: 'X-Verified-Team' },
  read: (header) => ({
    workbenchPairing: header('X-Verified-Workbench-Pairing'),
    adderKey: header('X-Verified-Adder'),
    projectId: header('X-Verified-Project'),
  }),
  pin: (v) => ({
    tabShowsAll: v.tabShowsAll ?? false,
    workbenchPairing: clamped(v.workbenchPairing, MAX_PAIRING_ID_LEN),
    adderKey: clamped(v.adderKey, ADDER_KEY_LENGTH),
    projectId: clamped(v.projectId, MAX_ITEM_ID_LEN),
  }),
});

export const newSessionAttachment: (
  verified: BaseVerifiedSession & OwnVerified,
  presenceId: string,
) => SessionAttachment = session.newSessionAttachment;
export const verifiedSessionOf: (request: Request) => BaseVerifiedSession & OwnVerified =
  session.verifiedSessionOf;
export const readSessionAttachment: (ws: WebSocket) => SessionAttachment | null =
  session.readSessionAttachment;
