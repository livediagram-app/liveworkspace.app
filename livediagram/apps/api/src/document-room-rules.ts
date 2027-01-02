// What a hello frame may put in the presence roster, what a reconnecting client is sent, and the room's flood cap:
// @liveworkspace/api-core's rules (room-rules.ts), bound to this app's colours and names, and whose answer an op may be.

import { createHelloPresence, claimedName } from '@liveworkspace/api-core/room-rules';
import { isProfilePictureUrl } from '@liveworkspace/sites/picture';
import { isSafeColourValue } from '@livediagram/document';

export {
  MAX_TAB_ID_LEN,
  admitFrame,
  resolveCatchup,
  type LoggedOp,
} from '@liveworkspace/api-core/room-rules';

/** The presence the room stores for a session. */
export const helloPresence = createHelloPresence({
  nameOf: claimedName,
  isSafeColour: isSafeColourValue,
  isPictureUrl: isProfilePictureUrl,
  logsRefused: (picture) => picture !== undefined && picture !== '',
});

// A Participant answers only as itself (docs/specs/013-workspace/share-roles.md "Integrity"): a dot names its voter,
// a response its participant and a comment reaction its reactor, and each must be the collab key the server pinned
// on its session (docs/specs/013-workspace/share-roles.md "The collab key"), so nobody answers in another's name.
// An idea names nobody.
export function answersAsSelf(op: unknown, key: string | undefined): boolean {
  if (typeof op !== 'object' || op === null) return false;
  const o = op as { kind?: unknown; voter?: unknown; delta?: unknown };
  if (o.kind === 'vote') return key !== undefined && o.voter === key;
  if (o.kind !== 'el-delta' || typeof o.delta !== 'object' || o.delta === null) return false;
  const d = o.delta as { kind?: unknown; participantId?: unknown; by?: unknown };
  if (d.kind === 'idea') return true;
  if (d.kind === 'response') return key !== undefined && d.participantId === key;
  // A reaction names its reactor (docs/specs/012-collaboration/comment-reactions.md).
  if (d.kind === 'comment-react') return key !== undefined && d.by === key;
  return false;
}
