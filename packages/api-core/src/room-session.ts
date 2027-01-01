// One session's state in an item's room (each product's docs/specs/015-api/api.md, Realtime model): what the room pins
// on each socket's serialized attachment at the upgrade, read from the headers only the api worker can set
// (routes/room-routes.ts). Each api's `room-session.ts` binds this once, with the facts only its own room reads.

import {
  COLLAB_KEY_HEADER,
  REACTION_PERSON_HEADER,
  sessionCollabKey,
  sessionReactionPerson,
} from '@liveworkspace/api-kit/collab-key';
import { isAccessLevel, type AccessLevel } from '@liveworkspace/api-schema/access-levels';

/** Everything every room knows about one session, persisted in the socket's serialized attachment so it SURVIVES
 *  HIBERNATION (an in-memory Map would silently lose it on eviction, wiping roles and presence for every connected
 *  peer).
 *
 *  Size: serializeAttachment enforces a small per-socket limit (2 KB historically). Every fact here is clamped to a few
 *  hundred bytes in all, comfortably under it. The clamps are what make that bound hold: hello payloads arrive straight
 *  off the wire, so without them a hostile frame could make serializeAttachment throw. */
export type BaseAttachment<Presence> = {
  /** The server-assigned ephemeral presence id (docs/specs/015-api/public-api-and-tokens.md), minted once at upgrade. */
  presenceId: string;
  /** The server-resolved role from X-Verified-Role: the trust boundary. It must never be re-derivable from anything the
   *  client sends, so it's captured at the upgrade and pinned here. */
  verifiedRole?: AccessLevel;
  /** The participant identity published via `hello` (its id and role force-stamped from the two fields above), with the
   *  `tabId` updated on every tab-focus op. `null` means "connected but hasn't said hello yet": those clients receive
   *  presence but aren't included in the presence list. */
  presence: Presence | null;
  /** The session's collab key (docs/specs/013-workspace/share-roles.md "The collab key"), from X-Verified-Collab-Key, or
   *  minted here for a session with no identity: what the roster's `key` is, and the only key its answers and reactions
   *  may name. Absent on an attachment from before it existed. */
  collabKey?: string;
  /** The person's public id the room stamps on each reaction this session leaves (docs/specs/012-collaboration/
   *  comment-reactions.md), from X-Verified-Reaction-Person. Absent with no identity. */
  reactionPerson?: string;
  /** This session belongs to a multiplayer session the room has already counted (docs/specs/017-telemetry/
   *  telemetry.md). See @liveworkspace/api-kit/room-multiplayer for why the mark lives here. */
  multiplayer?: boolean;
  /** The one tab this session is confined to (docs/specs/013-workspace/tab-scoped-share-links.md), from
   *  X-Verified-Tab-Scope. Null or absent: every tab. */
  tabScope?: string | null;
  /** The share code that admitted it, from X-Verified-Share-Code, so revoking or rescoping that code can close exactly
   *  its sockets. */
  shareCode?: string | null;
  /** The verified account's per-item person tag, from X-Verified-Person (docs/specs/024-agents/agent-changesets.md
   *  "Held elements", CS39): how the room tells an agent's owner's own sessions apart without holding an owner id. 64
   *  hex characters. */
  personTag?: string | null;
  /** An account holds this session, from X-Verified-Account (liveworkspace/docs/specs/003-accounts/accounts.md "Profile
   *  pictures"). Only such a session may put a Google picture on the roster, and only such a session is sent the
   *  pictures on it. */
  account?: boolean;
  /** The presence id this session follows (docs/specs/012-collaboration/follow-me-viewport.md "Who follows whom"), from
   *  its `follow` op; absent when it follows nobody. */
  following?: string;
  /** The API token whose ticket opened it (X-Verified-Api-Token, docs/specs/015-api/public-api-and-tokens.md "Revoking a
   *  token"), so revoking the token closes exactly its sockets. Absent for every other session. */
  apiToken?: string | null;
  /** When the index's grant this session holds lapses (epoch ms), from X-Verified-Grant-Exp; the room asks for a fresh
   *  one ROOM_GRANT_ASK_BEFORE_MS before (`renewAsked`) and drops the socket after. Absent for a session admitted
   *  without one (tests). */
  grantExp?: number | null;
  renewAsked?: boolean;
};

/** The server-verified facts every upgrade carries, as the api worker set them (empty header = none). */
export type BaseVerifiedSession = {
  verifiedRole?: AccessLevel;
  tabScope: string | null;
  shareCode: string | null;
  personTag: string | null;
  collabKey?: string | null;
  reactionPerson?: string | null;
  account?: boolean;
  apiToken?: string | null;
  grantExp?: number | null;
  /** The item's owner and team as the grant names them (null owner: a grant that names none). Not pinned to the session:
   *  the room takes them as its own copy. */
  head?: { owner: string | null; team: string | null };
};

// A person tag is a SHA-256 hex digest; the clamp keeps a forged header from bloating the attachment.
const MAX_PERSON_TAG_LEN = 64;
// An API token id is a UUID; the clamp keeps a forged header from bloating the attachment.
const MAX_API_TOKEN_ID_LEN = 64;
/** A workbench pairing id is a UUID. */
export const MAX_PAIRING_ID_LEN = 36;
/** An item id is usually a UUID, but an API or MCP client may choose a longer one, up to the items route's bound (200):
 *  the clamp keeps a forged header from bloating the attachment and never cuts an id the api accepts, since a cut id
 *  fails every later check against the real one (a grant's renewal, a participant write). */
export const MAX_ITEM_ID_LEN = 200;

/** A verified fact cut to its length, or null for none. */
export const clamped = (value: string | null | undefined, max: number): string | null =>
  value?.slice(0, max) ?? null;

export type RoomSessionBindings<V extends object, A extends object> = {
  /** The headers naming the item's owner and team. */
  head: { owner: string; team: string };
  /** The facts only this room reads off an upgrade. `header` answers null for an empty one. */
  read: (header: (name: string) => string | null) => V;
  /** What it pins of them on the session, each clamped. */
  pin: (verified: BaseVerifiedSession & V) => A;
};

export const createRoomSession =
  <Presence>() =>
  <V extends object, A extends object>(b: RoomSessionBindings<V, A>) => ({
    /**
     * Read the upgrade's verified headers. The room trusts them because only the worker can set them: clients reach the
     * Durable Object through the worker's stub, never directly. The role is pinned into the attachment so the hello
     * handler can re-stamp it onto the broadcast presence even after a hibernation cycle, defeating a crafted client
     * that lies in its own hello payload.
     */
    verifiedSessionOf: (request: Request): BaseVerifiedSession & V => {
      const header = (name: string) => request.headers.get(name) || null;
      const role = header('X-Verified-Role');
      return {
        verifiedRole: isAccessLevel(role) ? role : undefined,
        tabScope: header('X-Verified-Tab-Scope'),
        shareCode: header('X-Verified-Share-Code'),
        personTag: header('X-Verified-Person'),
        collabKey: header(COLLAB_KEY_HEADER),
        reactionPerson: header(REACTION_PERSON_HEADER),
        account: header('X-Verified-Account') === '1',
        apiToken: header('X-Verified-Api-Token'),
        grantExp: grantExpOf(header('X-Verified-Grant-Exp')),
        head: { owner: header(b.head.owner), team: header(b.head.team) },
        ...b.read(header),
      };
    },

    /**
     * A new session's attachment: a fresh presence id, no hello yet, and every verified fact clamped so a forged header
     * can't bloat the attachment past serializeAttachment's limit.
     *
     * The presence id is a fresh server-assigned random, NOT the connector's real owner id, so a co-present collaborator
     * (incl. a view-only share visitor) never reads an owner id off a presence frame. Being server-random it ALSO
     * defeats presence impersonation: a joiner can't claim another peer's id because it never sees or sets one.
     */
    newSessionAttachment: (
      v: BaseVerifiedSession & V,
      presenceId: string,
    ): BaseAttachment<Presence> & A => {
      const reactionPerson = sessionReactionPerson(v.reactionPerson);
      return {
        presenceId,
        verifiedRole: v.verifiedRole,
        presence: null,
        collabKey: sessionCollabKey(v.collabKey),
        ...(reactionPerson ? { reactionPerson } : {}),
        tabScope: v.tabScope,
        shareCode: v.shareCode,
        personTag: clamped(v.personTag, MAX_PERSON_TAG_LEN),
        account: v.account === true,
        grantExp: v.grantExp ?? null,
        ...(v.apiToken ? { apiToken: v.apiToken.slice(0, MAX_API_TOKEN_ID_LEN) } : {}),
        ...b.pin(v),
      };
    },

    /** A socket's session attachment. Null means "not a session we admitted" (or a corrupt attachment). */
    readSessionAttachment: (ws: WebSocket): (BaseAttachment<Presence> & A) | null => {
      try {
        return (ws.deserializeAttachment() as (BaseAttachment<Presence> & A) | null) ?? null;
      } catch {
        return null;
      }
    },
  });

// The grant's `exp` (epoch seconds) as epoch ms, or null.
function grantExpOf(value: string | null): number | null {
  const seconds = Number(value);
  return Number.isFinite(seconds) && seconds > 0 ? seconds * 1000 : null;
}
