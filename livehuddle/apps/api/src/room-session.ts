// One session's state in the document's room (docs/specs/015-api/api.md, Realtime model): what every room pins on a
// socket at the upgrade is @liveworkspace/api-core's (room-session.ts); this adds what only this room reads.

import {
  type BaseAttachment,
  type BaseVerifiedSession,
  MAX_ITEM_ID_LEN,
  clamped,
  createRoomSession,
} from '@liveworkspace/api-core/room-session';
import { isCollabKey } from '@liveworkspace/api-schema/collab-key';
import { cutParticipantName } from '@livehuddle/api-schema';
import { ADDER_KEY_LENGTH } from '@livehuddle/document';
import type { ParticipantPresence } from './types';

/** What only this room pins on a session. */
type OwnFacts = {
  // The collab key was minted here, the upgrade naming none (a session with no identity). Its first hello's
  // `visitor` secret then gives it its browser's key instead (visitor-key.ts), and this is cleared.
  keyMinted?: boolean;
  // The collab key was made from the browser's own visitor secret (visitor-key.ts), which a browser chooses: it
  // tells one browser's visits apart for the roster, and is never a person the room may count on (the call meter
  // counts such a session by its connection, calls/call-meter.ts).
  keyVisitor?: boolean;
  // The person's presence name (docs/specs/014-identity/auth-and-guest-access.md "Presence names"), their profile's
  // name as the api read it at the upgrade (X-Verified-Name), moved on by a rename the api relays
  // (`/presence-name`). The hello's name is never read. Absent with no identity, or no profile.
  verifiedName?: string;
  // Whether the api resolved this upgrade as the document's OWNER (docs/specs/012-collaboration/facilitator.md). A
  // boolean, never an id: it is the one thing the facilitator baton needs that role alone cannot answer ("the owner
  // can always take it back"), and carrying it as a bit keeps docs/specs/015-api/public-api-and-tokens.md §6's
  // promise that no real identity reaches the room.
  isOwner?: boolean;
  // A Participant's adder key, from X-Verified-Adder (docs/specs/013-workspace/share-roles.md "Integrity"): what the
  // room stamps on the stickies and text it adds. 32 hex characters.
  adderKey?: string | null;
  // The document this room serves, from X-Verified-Document, so a Participant's write knows its row. The room is
  // named after it, so every session carries the same value.
  documentId?: string | null;
  // The session's editor takes a busy room's coalesced `batch` frames, from its `hello` (docs/specs/015-api/api.md
  // "A busy room bounds its presence fan-out").
  batches?: boolean;
  // The session's editor reads lean avatar packets, from its `hello` (the same section).
  leanAvatars?: boolean;
  // The Realtime session this connection's call proved with its `call-session` op
  // (docs/specs/012-collaboration/proximity-audio.md "The wire"), so the mint route can ask the room who it is.
  callSession?: string | null;
};

export type SessionAttachment = BaseAttachment<ParticipantPresence> & OwnFacts;

/** The upgrade header carrying the person's presence name, URI-encoded (a header holds no character past Latin-1). */
export const PRESENCE_NAME_HEADER = 'X-Verified-Name';

/** A presence name as the header carries it, cut to the participant name's length; null for none or a bad encoding. */
export function presenceNameHeader(name: string | null | undefined): string {
  return name ? encodeURIComponent(cutParticipantName(name)) : '';
}

function presenceNameOf(value: string | null): string | null {
  if (!value) return null;
  try {
    return cutParticipantName(decodeURIComponent(value).trim()) || null;
  } catch {
    return null;
  }
}

/** What only this room reads off an upgrade. */
type OwnVerified = {
  isOwner: boolean;
  name?: string | null;
  adderKey: string | null;
  documentId: string | null;
};

const session = createRoomSession<ParticipantPresence>()<OwnVerified, OwnFacts>({
  head: { owner: 'X-Verified-Item-Owner', team: 'X-Verified-Item-Team' },
  read: (header) => ({
    isOwner: header('X-Verified-Owner') === '1',
    name: presenceNameOf(header(PRESENCE_NAME_HEADER)),
    adderKey: header('X-Verified-Adder'),
    documentId: header('X-Verified-Document'),
  }),
  pin: (v) => ({
    ...(isCollabKey(v.collabKey) ? {} : { keyMinted: true }),
    ...(v.name ? { verifiedName: cutParticipantName(v.name) } : {}),
    isOwner: v.isOwner,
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
