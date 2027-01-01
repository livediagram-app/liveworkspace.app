// One session's state in the document's room (docs/specs/015-api/api.md, Realtime model): what every room pins on a
// socket at the upgrade is @liveworkspace/api-core's (room-session.ts); this adds what only this room reads.

import {
  type BaseAttachment,
  type BaseVerifiedSession,
  MAX_ITEM_ID_LEN,
  MAX_PAIRING_ID_LEN,
  clamped,
  createRoomSession,
} from '@liveworkspace/api-core/room-session';
import { ADDER_KEY_LENGTH } from '@livediagram/document';
import type { ParticipantPresence } from './types';

/** What only this room pins on a session. */
type OwnFacts = {
  // Whether the api resolved this upgrade as the document's OWNER (docs/specs/012-collaboration/facilitator.md). A
  // boolean, never an id: it is the one thing the facilitator baton needs that role alone cannot answer ("the owner
  // can always take it back"), and carrying it as a bit keeps docs/specs/015-api/public-api-and-tokens.md §6's
  // promise that no real identity reaches the room.
  isOwner?: boolean;
  // The caller's network, hashed with the document id, from X-Verified-Network
  // (docs/specs/012-collaboration/vote-integrity.md): what caps one network's poll answers. 32 hex characters.
  networkTag?: string | null;
  // The key this session answered the running poll under, so a socket cannot become a second person in the same poll
  // (docs/specs/012-collaboration/vote-integrity.md).
  pollAnsweredAs?: { pollId: string; key: string } | null;
  // The workbench pairing that opened this session (docs/specs/013-workspace/workbench-embeds.md), from
  // X-Verified-Workbench-Pairing, so unpairing or revoking its token closes exactly its sockets.
  workbenchPairing?: string | null;
  // A view-only ticket opened it (an MCP live view, X-Verified-View-Only): it watches and never says hello, and the
  // room counts it apart from the people (docs/specs/015-api/api.md "A room holds at most 100 connections").
  viewOnly?: boolean;
  // A Participant's adder key, from X-Verified-Adder (docs/specs/013-workspace/share-roles.md "Integrity"): what the
  // room stamps on the stickies and text it adds. 32 hex characters.
  adderKey?: string | null;
  // The document this room serves, from X-Verified-Document, so a Participant's write knows its row. The room is
  // named after it, so every session carries the same value.
  documentId?: string | null;
  // The session's editor takes a busy room's coalesced `batch` frames, from its `hello` (docs/specs/015-api/api.md
  // "A busy room bounds its presence fan-out").
  batches?: boolean;
};

export type SessionAttachment = BaseAttachment<ParticipantPresence> & OwnFacts;

// A network tag is a 32-hex digest; the clamp keeps a forged header from bloating the attachment.
const MAX_NETWORK_TAG_LEN = 32;

/** What only this room reads off an upgrade. */
type OwnVerified = {
  isOwner: boolean;
  networkTag: string | null;
  workbenchPairing: string | null;
  viewOnly?: boolean;
  adderKey: string | null;
  documentId: string | null;
};

const session = createRoomSession<ParticipantPresence>()<OwnVerified, OwnFacts>({
  head: { owner: 'X-Verified-Item-Owner', team: 'X-Verified-Item-Team' },
  read: (header) => ({
    isOwner: header('X-Verified-Owner') === '1',
    networkTag: header('X-Verified-Network'),
    workbenchPairing: header('X-Verified-Workbench-Pairing'),
    viewOnly: header('X-Verified-View-Only') === '1',
    adderKey: header('X-Verified-Adder'),
    documentId: header('X-Verified-Document'),
  }),
  pin: (v) => ({
    isOwner: v.isOwner,
    networkTag: clamped(v.networkTag, MAX_NETWORK_TAG_LEN),
    pollAnsweredAs: null,
    workbenchPairing: clamped(v.workbenchPairing, MAX_PAIRING_ID_LEN),
    ...(v.viewOnly ? { viewOnly: true } : {}),
    adderKey: clamped(v.adderKey, ADDER_KEY_LENGTH),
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
