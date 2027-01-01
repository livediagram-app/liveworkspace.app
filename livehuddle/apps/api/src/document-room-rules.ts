// What a hello frame may put in the presence roster, what a reconnecting client is sent, and the room's flood cap:
// @liveworkspace/api-core's rules (room-rules.ts), bound to this app's colours and names, and whose answer an op may be.

import {
  createHelloPresence,
  presenceColourOf,
  type HelloSession,
} from '@liveworkspace/api-core/room-rules';
import { isProfilePictureUrl } from '@liveworkspace/sites/picture';
import {
  isPlayAct,
  isSafeColourValue,
  playActIsEditors,
  playActSigner,
} from '@livehuddle/document';
import { cutParticipantName, guestNameForKey } from '@livehuddle/api-schema';

export {
  MAX_TAB_ID_LEN,
  admitFrame,
  resolveCatchup,
  type LoggedOp,
} from '@liveworkspace/api-core/room-rules';

// Build the presence the room will store for a session, from what the client
// claimed plus what the server already knows about it.
//
// The server-resolved role and the server-assigned ephemeral id ALWAYS win:
// the hello frame's own `role` / `id` are not trusted. The id override hides
// the real owner id (docs/specs/015-api/public-api-and-tokens.md §6) and stops a joiner impersonating another
// peer; the role override is the Viewer / Editor lie-defence. Both come from
// the socket attachment, the only per-session store that survives hibernation.
//
// Fields are built explicitly rather than spread, and every string is
// length-clamped, so a hostile hello can neither smuggle arbitrary keys into
// the attachment nor blow its size budget.
// The name the room shows for a session (docs/specs/014-identity/auth-and-guest-access.md "Presence names"): the
// server's pick, never the hello's. A person (an account or a guest) goes by their profile's name, read by the api at
// the upgrade; a session with no identity by the name its browser typed in the join dialog, kept by the room under its
// collab key; and anyone with neither by the guest name of their collab key, the same on every reload.
export function presenceNameFor(session: {
  presenceId: string;
  verifiedName?: string;
  collabKey?: string;
  visitorName?: string | null;
}): string {
  return (
    session.verifiedName ||
    session.visitorName ||
    guestNameForKey(session.collabKey ?? session.presenceId)
  );
}

// A name a person typed, as the room keeps it: trimmed and cut to the participant name's length; null when nothing is
// left.
export function typedPresenceName(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  return cutParticipantName(value.trim()) || null;
}

// A colour a client sent, as the room keeps it: a colour that could load something from outside is no colour
// (@livehuddle/document unsafe-colours.ts), and a long one is cut. '' when it is none.
export const presenceColour = presenceColourOf(isSafeColourValue);

/** The presence the room stores for a session. `visitorName` is the name the room keeps for this browser, for a session
 *  with no identity (db/visitor-names.ts). */
export const helloPresence = createHelloPresence<
  HelloSession & { verifiedName?: string },
  [visitorName?: string | null]
>({
  // Never the hello's `name`: a client could otherwise appear under any name it liked (Work Tracker 797).
  nameOf: (_claimed, session, visitorName = null) => presenceNameFor({ ...session, visitorName }),
  isSafeColour: isSafeColourValue,
  isPictureUrl: isProfilePictureUrl,
  logsRefused: (picture) => picture !== undefined && picture !== '',
});

// A Participant answers only as itself (docs/specs/013-workspace/share-roles.md "Integrity"). Comment reactions,
// which named the session's collab key, left with comments (docs/specs/002-project-scope/not-in-livehuddle.md
// "Comments, actions, links and notes"); `_key` stays in the signature for the gate that passes it.
//
// A notice board note is signed with the server-verified adder key instead (docs/specs/009-elements/social-pieces.md
// "Notice Board"): a pin's note and an unpin must both name it. Every screen, and the room's write into the stored
// board, removes a note only while the unpin's `by` is still its signer, so a Participant unpins only what it
// pinned.
export function answersAsSelf(
  op: unknown,
  _key: string | undefined,
  adderKey: string | null = null,
): boolean {
  if (typeof op !== 'object' || op === null) return false;
  const o = op as { kind?: unknown; delta?: unknown };
  if (o.kind !== 'el-delta' || typeof o.delta !== 'object' || o.delta === null) return false;
  const d = o.delta as { kind?: unknown; by?: unknown; note?: unknown };
  const signer = adderKey !== null && adderKey !== '' ? adderKey : null;
  if (d.kind === 'notice-pin') {
    const note = d.note as { by?: unknown } | null | undefined;
    return signer !== null && typeof note === 'object' && note !== null && note.by === signer;
  }
  if (d.kind === 'notice-unpin') return signer !== null && d.by === signer;
  // A Timer's or Stopwatch's press names nobody (docs/specs/009-elements/timer-and-stopwatch.md "Share roles"):
  // anyone who takes part runs it, so there is no one to impersonate.
  if (d.kind === 'piece-timer') return true;
  // An Arcade Machine score is signed with the adder key, as a note is (docs/specs/009-elements/social-pieces.md
  // "High Scores"), so a Participant posts only as itself.
  if (d.kind === 'arcade-score') {
    const score = (d as { score?: unknown }).score as { by?: unknown } | null | undefined;
    return signer !== null && typeof score === 'object' && score !== null && score.by === signer;
  }
  // A gathering piece's act (docs/specs/009-elements/gathering-pieces.md "The wire"): a board act and a song name
  // their signing key, which must be the Participant's own; the balloons' message is an Editor's alone; the rest
  // (a burst, a garden's minutes and watering, a stop) name nobody.
  if (d.kind === 'piece-play') {
    const act = (d as { act?: unknown }).act;
    if (!isPlayAct(act) || playActIsEditors(act)) return false;
    const by = playActSigner(act);
    return by === null || (signer !== null && by === signer);
  }
  // A Whiteboard's marks are signed with the adder key, as a note is (docs/specs/009-elements/whiteboard.md "Share
  // roles"): a Participant draws only as itself and erases only marks it signed. Its clear is an Editor's.
  if (d.kind === 'board-mark') {
    const mark = (d as { mark?: unknown }).mark as { by?: unknown } | null | undefined;
    return signer !== null && typeof mark === 'object' && mark !== null && mark.by === signer;
  }
  if (d.kind === 'board-erase') {
    const marks = (d as { marks?: unknown }).marks;
    return (
      signer !== null &&
      Array.isArray(marks) &&
      marks.length > 0 &&
      marks.every(
        (m) => typeof m === 'object' && m !== null && (m as { by?: unknown }).by === signer,
      )
    );
  }
  return false;
}
