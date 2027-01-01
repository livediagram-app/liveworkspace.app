// One session's state in a liveknowledge document's room (docs/specs/015-api/api.md, Realtime model): what every room pins on a
// socket at the upgrade is @liveworkspace/api-core's (room-session.ts); this adds what only this room reads.

import {
  type BaseAttachment,
  type BaseVerifiedSession,
  MAX_ITEM_ID_LEN,
  MAX_PAIRING_ID_LEN,
  clamped,
  createRoomSession,
} from '@liveworkspace/api-core/room-session';
import type { StoredArticleHold } from './room-article-holds';
import type { ParticipantPresence } from './types';

/** What only this room pins on a session. */
type OwnFacts = {
  // The workbench pairing that opened this session (docs/specs/013-workspace/workbench-embeds.md), from
  // X-Verified-Workbench-Pairing, so unpairing or revoking its token closes exactly its sockets.
  workbenchPairing?: string | null;
  // The document this room serves, from X-Verified-Document, so a Participant's write knows its row. The room is
  // named after it, so every session carries the same value.
  documentId?: string | null;
  // The paragraph (or cell) this session holds while writing (docs/specs/007-editor/article-pages.md "Holding a
  // paragraph"): on the attachment so it survives hibernation and goes with the socket. Its ids are bounded by
  // parseArticleHold (64 characters each, the tab 128).
  articleHold?: StoredArticleHold;
};

export type SessionAttachment = BaseAttachment<ParticipantPresence> & OwnFacts;

/** What only this room reads off an upgrade. */
type OwnVerified = {
  workbenchPairing: string | null;
  documentId: string | null;
};

const session = createRoomSession<ParticipantPresence>()<OwnVerified, OwnFacts>({
  head: { owner: 'X-Verified-Owner', team: 'X-Verified-Team' },
  read: (header) => ({
    workbenchPairing: header('X-Verified-Workbench-Pairing'),
    documentId: header('X-Verified-Document'),
  }),
  pin: (v) => ({
    workbenchPairing: clamped(v.workbenchPairing, MAX_PAIRING_ID_LEN),
    documentId: clamped(v.documentId, MAX_ITEM_ID_LEN),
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
