// The decisions an item's realtime room makes that are pure functions of their inputs: what a hello frame is allowed to
// put in the presence roster, what a reconnecting client gets back when it asks what it missed, and whether a frame is
// one too many.
//
// The first is a trust boundary (each product's docs/specs/015-api/public-api-and-tokens.md), the second a five-case
// ladder (docs/specs/012-collaboration/realtime-conflict-resolution.md, Level 1) whose branches are easy to state and
// awkward to reach through a live WebSocket. Kept as functions taking plain values, so none touches a socket or storage:
// the room stays the owner of everything stateful. Each api's `<item>-room-rules.ts` binds them once.

import type { AccessLevel } from '@liveworkspace/api-schema/access-levels';
import {
  MAX_COLOR_LEN,
  cutParticipantName,
  type ParticipantPresence,
} from '@liveworkspace/api-schema/participants';

/** A tabId is clamped like the name and colour so a hostile hello can't push an oversize string into the socket
 *  attachment. */
export const MAX_TAB_ID_LEN = 128;

/** What a client sent in its `hello`, before any of it is believed. */
type ClaimedPresence = Partial<ParticipantPresence> | null | undefined;

/** What the room already knows of a session when it says hello. `verifiedRole` is absent for a session that upgraded
 *  before the role was stamped. */
export type HelloSession = {
  presenceId: string;
  verifiedRole?: AccessLevel;
  account?: boolean;
  collabKey?: string;
};

export type HelloBindings<S extends HelloSession, Extra extends unknown[]> = {
  /** The name the roster shows, cut to the participant name's length: the one claimed, or the one the server knows. */
  nameOf: (claimed: unknown, session: S, ...extra: Extra) => string;
  /** Whether this is a colour and no more: one that could load something from outside is none (the product's document
   *  model, unsafe-colours.ts). */
  isSafeColour: (claimed: string) => boolean;
  /** Whether this is a Google picture's URL (@liveworkspace/sites/picture). */
  isPictureUrl: (claimed: unknown) => claimed is string;
  /** Whether a picture that is not kept is logged as rejected. */
  logsRefused: (claimed: unknown) => boolean;
};

/** The name a hello claims, cut to the participant name's length; '' when it is none. */
export const claimedName = (claimed: unknown): string =>
  typeof claimed === 'string' ? cutParticipantName(claimed) : '';

/** A colour a client sent, as the room keeps it: cut to length, '' when it is none. */
export const presenceColourOf =
  (isSafe: (claimed: string) => boolean) =>
  (claimed: unknown): string =>
    typeof claimed === 'string' && isSafe(claimed) ? claimed.slice(0, MAX_COLOR_LEN) : '';

/** Build the presence the room will store for a session, from what the client claimed plus what the server already
 *  knows about it.
 *
 *  The server-resolved role and the server-assigned ephemeral id ALWAYS win: the hello frame's own `role` / `id` are not
 *  trusted. The id override hides the real owner id and stops a joiner impersonating another peer; the role override is
 *  the Viewer / Editor lie-defence. Both come from the socket attachment, the only per-session store that survives
 *  hibernation.
 *
 *  Fields are built explicitly rather than spread, and every string is length-clamped, so a hostile hello can neither
 *  smuggle arbitrary keys into the attachment nor blow its size budget. */
export const createHelloPresence =
  <S extends HelloSession = HelloSession, Extra extends unknown[] = []>(
    b: HelloBindings<S, Extra>,
  ) =>
  (claimed: ClaimedPresence, session: S, ...extra: Extra): ParticipantPresence => {
    const c = claimed ?? {};
    const presence: ParticipantPresence = {
      id: session.presenceId,
      name: b.nameOf(c.name, session, ...extra),
      color: presenceColourOf(b.isSafeColour)(c.color),
      role: session.verifiedRole,
    };
    if (typeof c.tabId === 'string') presence.tabId = c.tabId.slice(0, MAX_TAB_ID_LEN);
    // The collab key (docs/specs/013-workspace/share-roles.md "The collab key") is the SESSION's, pinned at the upgrade
    // from the caller's identity (or minted for a session with none), never the one the hello claims: it is what a
    // person's dots, responses and reactions are recorded under, so a claimable key let anyone answer or react in
    // another's name. A session from before the field has no key, and so records no answer until it reconnects.
    if (session.collabKey) presence.key = session.collabKey;
    // The Google picture (liveworkspace/docs/specs/003-accounts/accounts.md "Profile pictures"): kept only from a session
    // an account holds, and only when it is a Google picture URL. Refused whole, never clamped: a cut URL is a broken
    // image.
    if (session.account && b.isPictureUrl(c.picture)) presence.picture = c.picture;
    else if (b.logsRefused(c.picture)) {
      console.info('[profile-picture] rejected', session.account ? 'invalid_url' : 'not_account');
    }
    return presence;
  };

export type LoggedOp = { seq: number; from: string; op: unknown };

// Decide what a client's `sync` gets back, given the last epoch + seq it
// applied (docs/specs/012-collaboration/realtime-conflict-resolution.md, Level 1):
//
//   - Same epoch, caught up (lastSeq >= seq) → empty delta.
//   - Same epoch, within the log window → replay ops after lastSeq.
//   - Same epoch but behind the trimmed log floor → resync (we no longer
//     hold the ops it missed).
//   - Fresh client (no epoch, lastSeq 0) → replay the whole current log;
//     element ops apply idempotently by id, so re-applying ops the client
//     already has from its D1 hydrate is harmless.
//   - Any other epoch mismatch with prior progress → resync: the client saw a
//     previous room instance and we can't map its seq onto ours.
export function resolveCatchup(
  asked: { epoch: string | null; lastSeq: number },
  room: { epoch: string; seq: number; opLog: readonly LoggedOp[] },
): { ops: LoggedOp[]; resync: boolean } {
  const floor = room.opLog.length ? room.opLog[0]!.seq : room.seq + 1;
  if (asked.epoch === room.epoch) {
    if (asked.lastSeq >= room.seq) return { ops: [], resync: false };
    if (asked.lastSeq + 1 >= floor)
      return { ops: room.opLog.filter((e) => e.seq > asked.lastSeq), resync: false };
    return { ops: [], resync: true };
  }
  if (!asked.epoch && asked.lastSeq === 0) return { ops: room.opLog.slice(), resync: false };
  return { ops: [], resync: true };
}

/** One session's sliding-window frame counter. Resets on hibernation. */
export type RateWindow = { count: number; windowStart: number };

// The per-session flood cap, as a pure decision: given the window a socket is
// currently in and the time now, may this frame through, and what is the
// window afterwards?
//
// Applied to EVERY parsed frame, not just ops. A legitimate client sends one
// `hello` per connection, but each `hello` re-runs the O(N^2) presence fanout,
// so an uncapped `hello` loop was a flood path straight through the door the
// cap exists to close.
//
// The window is a simple reset-on-expiry rather than a rolling average: a
// burst right after a boundary can briefly reach twice the cap, which is fine
// for a flood defence and much cheaper than keeping timestamps per frame.
//
// The three branches are the whole behaviour, and the room's own test has to
// build a second room to reach the third, so they are worth being able
// to state directly.
export function admitFrame(
  rate: RateWindow | undefined,
  now: number,
  cap: number,
): { admit: boolean; rate: RateWindow } {
  // No window, or the last one has aged out: this frame opens a fresh one.
  if (!rate || now - rate.windowStart >= 1000) {
    return { admit: true, rate: { count: 1, windowStart: now } };
  }
  // At the cap: drop the frame and leave the window untouched, so a flooding
  // socket cannot extend its own window by continuing to send.
  if (rate.count >= cap) return { admit: false, rate };
  return { admit: true, rate: { count: rate.count + 1, windowStart: rate.windowStart } };
}
