// One inbound frame on a room socket (site-room.ts webSocketMessage) and what it asks of the room: hello, identity,
// grant, sync (catch-up), the selection lock, a follow, and a relayed op. Each takes the room.
import { SITE_FORMAT, isRoomOpRef, parseBuildId, MAX_SELECTION_IDS } from '@livesites/api-schema';
import { imageIdsNamedByOp, namesForeignImage } from '@liveworkspace/api-kit/image-refs';
import { opForTheWire, stampCommentAuthor } from '@livesites/design';
import { selectionFromOp } from '@liveworkspace/api-core/room-selections';
import type { ClientMessage } from '../types';
import { MAX_TAB_ID_LEN, admitFrame, helloPresence, resolveCatchup } from '../site-room-rules';
import { sendCatchup as sendResolvedCatchup } from '@liveworkspace/index-app/room/sessions/order';
import { noteFollow, releaseSelectionLock } from '@liveworkspace/index-app/room/sessions/presence';
import { componentIdsNamedBy, opFromScopedSender } from '../room-scope';
import { gateClientOp } from '../room-op-gate';
import { helloChangesRoster } from '@liveworkspace/api-kit/room-roster';
import { type SessionAttachment } from '../room-session';
import { noteLiveSources } from '../connected/source-people';
import { ensureSchema } from './site-room-content';
import type { SiteRoom } from './site-room';
import { sequenceMutation } from '@liveworkspace/index-app/room/sessions/order';
import { sendTo } from '@liveworkspace/index-app/room/sessions/sockets';
import { FRAME_RULES, noteMultiplayer } from './site-room-presence';
import { frameCapFor, frameChars } from '@liveworkspace/api-kit/participant-pending';
import { parseRoomFrame } from '@liveworkspace/api-kit/room-frame';

// Max ops a single session may broadcast per 1s window. Far above any
// legit client (cursor / laser broadcasts are throttled to a few dozen
// per second), so this only ever bites a flood.
const OP_RATE_CAP = 240;

// Length clamp on the tab id we persist into the attachment from hello /
// tab-focus frames. Real tab ids are UUIDs (36 chars); the clamp only
// exists so a hostile frame can't balloon the attachment (see the size
// note on SessionAttachment). MAX_TAB_ID_LEN comes from ./site-room-rules,
// which owns the clamp it applies to a hello frame's tabId.

// Hibernation event handler: one inbound frame from one socket. The DO
// may have just been re-materialized from cold: everything this needs
// beyond flood control comes from the socket's attachment.
export function webSocketMessage(
  room: SiteRoom,
  ws: WebSocket,
  message: string | ArrayBuffer,
): void {
  // Drop an oversized frame, or one nested past the depth cap, before parsing / broadcasting it
  // (@liveworkspace/api-kit/room-frame): ops are re-broadcast opaquely to every peer and written back out on every
  // catch-up, so without the caps one socket could fan a multi-MB payload out to the whole room, or leave an op no
  // catch-up can serialise. Binary frames aren't part of the protocol, and JSON that is no record is dropped too.
  const frame = parseRoomFrame(message);
  if (!frame) return;
  const msg = frame as ClientMessage;
  const session = room.readSession(ws);
  if (!session) return;
  // Per-session frame-rate cap (sliding 1s window). The decision is
  // admitFrame in site-room-rules; this is the socket plumbing.
  // A Participant's content has a burst's worth more: a closing page sends its last change at once.
  const cap = frameCapFor(OP_RATE_CAP, session.verifiedRole, msg);
  const decision = admitFrame(room.opRates.get(ws), Date.now(), cap);
  room.opRates.set(ws, decision.rate);
  if (!decision.admit) return;
  if (msg.kind === 'grant') {
    room.state.waitUntil(room.renewGrant(ws, (msg as { grant?: unknown }).grant));
    return;
  }
  if (msg.kind === 'identity') {
    // An identity update over the open socket (liveworkspace/docs/specs/003-accounts/accounts.md "Profile pictures"): Show My Google
    // Picture flipped. The hello rules again, keeping the tab this session is on, then a fresh roster. Not a
    // join, so none of the join's side effects run, and a session that never said hello has nothing to update.
    if (!session.presence) return;
    const next = helloPresence(msg.participant, session);
    if (session.presence.tabId !== undefined) next.tabId = session.presence.tabId;
    if (session.presence.besideTabId !== undefined) next.besideTabId = session.presence.besideTabId;
    ws.serializeAttachment({ ...session, presence: next } satisfies SessionAttachment);
    room.broadcastPresence();
    return;
  }
  if (msg.kind === 'hello') {
    // Force the server-resolved role AND the server-assigned ephemeral id
    // onto the stored presence: the hello frame's own `role` / `id` are
    // not trusted. The id override hides the real owner id (docs/specs/015-api/public-api-and-tokens.md §6)
    // and stops a joiner impersonating another peer; the role override is
    // the Viewer / Editor lie-defence. Both come from the attachment, the
    // only per-session store that survives hibernation. Fields are built
    // explicitly (not spread) and length-clamped so a hostile hello can't
    // smuggle arbitrary keys or oversize strings into the attachment:
    // see the size note on SessionAttachment.
    const presence = helloPresence(msg.participant, session);
    ws.serializeAttachment({ ...session, presence } satisfies SessionAttachment);
    // The session's own collab key, to its socket alone (docs/specs/013-workspace/share-roles.md "The collab
    // key"): its editor records its answers and reactions under it from now on.
    if (presence.key) sendTo(room, ws, { kind: 'collab-key', key: presence.key });
    // Where the ordered stream stands as this session joins, so a later
    // reconnect asks for what came after it, not for the whole log.
    sendTo(room, ws, { kind: 'cursor', epoch: room.epoch, seq: room.seq });
    // The server's design format number (docs/specs/016-platform/new-version-prompt.md): an editor
    // older than it offers a reload. With the live build id (docs/specs/016-platform/stale-builds.md).
    const build = parseBuildId(room.roomEnv?.BUILD_ID);
    sendTo(room, ws, { kind: 'format', format: SITE_FORMAT, ...(build ? { build } : {}) });
    // A repeat hello that changes nothing on the roster sends nobody a new one, so one socket cannot make the
    // room rebuild every roster at the frame-rate cap. Nobody new is present either, so no multiplayer note.
    if (helloChangesRoster(session.presence, presence)) {
      room.broadcastPresence();
      noteMultiplayer(room);
    }
    return;
  }
  if (msg.kind === 'facilitator') {
    // The baton went with the session tools; freeing a held element is all this frame still asks.
    if (msg.action === 'unlock') releaseSelectionLock(room, session, msg.target, msg.elementId);
    return;
  }
  if (msg.kind === 'sync') {
    // A (re)connecting client asks what it missed (docs/specs/012-collaboration/realtime-conflict-resolution.md, Level 1).
    // Answer from the in-memory op log or tell it to re-hydrate. Costs
    // no state change, so it's allowed from any connected session
    // (a view-only peer needs to catch up too).
    sendCatchup(room, ws, msg.epoch, typeof msg.lastSeq === 'number' ? msg.lastSeq : 0);
    return;
  }
  if (msg.kind === 'op') {
    const sender = session.presence;
    if (!sender) return;
    // The role gate (room-op-gate.ts): what this session may relay, by its server-verified role.
    const gate = gateClientOp(msg.op, {
      role: sender.role,
      tabScope: session.tabScope ?? null,
      key: sender.key,
    });
    if (gate.kind === 'drop') return;
    const foreignMain = placesForeignMain(room, session.tabScope ?? null, msg.op);
    if (gate.kind === 'participant-content') {
      const writer = {
        ws,
        chars: frameChars(message),
        presenceId: sender.id,
        siteId: session.siteId ?? null,
        adderKey: session.adderKey ?? null,
      };
      // Their save waits for an answer to each op, a dropped one too.
      if (foreignMain) room.participantWrites.refuse(writer, msg.ref);
      else void room.participantWrites.applyContentOp(writer, msg.op, msg.ref);
      return;
    }
    if (foreignMain) return;
    if (namesForeignPicture(room, session.tabScope ?? null, sender.role, msg.op)) return;
    // An Editor's element op the validator refuses goes nowhere; its sender alone hears why
    // (docs/specs/012-collaboration/realtime-conflict-resolution.md "An invalid element").
    if (!(gate.kind === 'relay' && gate.presence) && refusesElementOp(room, ws, msg)) return;
    const opKind = (msg.op as { kind?: unknown } | null | undefined)?.kind;
    const isPresenceOp = gate.kind === 'relay' && gate.presence;
    // Remember the sender's current tab so a future joiner learns it
    // from the presence list (tab-focus ops only fire on a switch, so
    // they're invisible to anyone who joins afterwards). Persisted to
    // the attachment: in-memory-only would forget everyone's tab on
    // the next hibernation and mis-place peers for every later joiner.
    // The live relay below still drives real-time updates for peers
    // already connected.
    // Every selection is noted for the api's held check, whatever the role; the check answers only
    // the sessions that may change the content (liveSessions, docs/specs/024-agents/agent-changesets.md
    // "Held elements"). The DO's output gate holds
    // what follows until the write lands.
    if (opKind === 'select') {
      void room.selections
        .note(sender.id, selectionFromOp(msg.op, MAX_SELECTION_IDS))
        .catch(() => {});
    }
    if (opKind === 'tab-focus') {
      const { tabId, besideTabId } = msg.op as { tabId?: unknown; besideTabId?: unknown };
      if (typeof tabId === 'string') {
        sender.tabId = tabId.slice(0, MAX_TAB_ID_LEN);
        // The other pane of a side by side split (docs/specs/007-editor/split-view.md "Presence"),
        // clamped like tabId; anything but a string clears it. A tab-scoped session has one tab
        // and no split, so it never holds one.
        if (typeof besideTabId === 'string' && !session.tabScope)
          sender.besideTabId = besideTabId.slice(0, MAX_TAB_ID_LEN);
        else delete sender.besideTabId;
        ws.serializeAttachment({ ...session, presence: sender } satisfies SessionAttachment);
      }
    }
    // A follow is the room's to keep, never relayed: it tells the people followed, on their own sockets.
    if (opKind === 'follow') {
      noteFollow(room, ws, session, sender, msg.op);
      return;
    }
    // Presence ops relay unordered (ephemeral, no catch-up). Mutation
    // ops get a monotonic seq within the epoch and land in the catch-up
    // log so a reconnecting peer can replay the delta (docs/specs/012-collaboration/realtime-conflict-resolution.md, Level 1).
    if (isPresenceOp) {
      room.broadcast({ kind: 'op', from: sender.id, op: msg.op }, ws);
    } else {
      // No comment author id leaves the room, whatever a client sent: it is
      // the author's owner id, a guest's credential. And a posted comment
      // carries the name of the session that sent it, the one on its
      // cursor, not whatever the frame claimed (docs/specs/012-collaboration/collab-race-hardening.md).
      // A scoped session's whole tab relays without its name (room-scope.ts): the name is structure.
      const op = stampCommentAuthor(
        opForTheWire(opFromScopedSender(msg.op, session.tabScope ?? null)),
        sender,
        session.reactionPerson ?? null,
      );
      // Before anyone hears it: a connected source it brings is this sender's, whoever saves it.
      if (room.storedSchema()) {
        ensureSchema(room);
        noteLiveSources(
          { sql: room.state.storage.sql, writes: room.writes, noted: room.noted },
          op,
          session.reactionPerson ?? null,
        );
      }
      const seq = sequenceMutation(room, sender.id, op, ws);
      // A Participant's own comment reaction (docs/specs/012-collaboration/comment-reactions.md) is written by
      // the room, as stamped: a Participant never saves a whole tab.
      if (gate.kind === 'participant-reaction') {
        void room.participantWrites.writeReaction(session.siteId ?? null, op);
      }
      // The relay skips the sender, so tell it the seq its op took: its own
      // ops are already applied, and a reconnect must not replay them. The
      // op's `ref` comes back with it, so a save waiting on this op knows the
      // ledger has it (docs/specs/012-collaboration/collab-race-hardening.md phase 6).
      const ref = isRoomOpRef(msg.ref) ? { ref: msg.ref } : {};
      sendTo(room, ws, { kind: 'cursor', epoch: room.epoch, seq, ...ref });
    }
  }
}

// Answer a client's `sync` (docs/specs/012-collaboration/realtime-conflict-resolution.md, Level 1): given the last epoch+seq it
// applied, either replay the ops it missed or tell it to re-hydrate.
//
//   - Same epoch, caught up (lastSeq >= seq) → empty delta.
//   - Same epoch, within the log window → replay ops after lastSeq.
//   - Same epoch but behind the trimmed log floor → resync (we no longer
//     hold the ops it missed).
//   - Fresh client (no epoch, lastSeq 0) → replay the whole current log;
//     element ops apply idempotently by id, so re-applying ops the client
//     already has from its D1 hydrate is harmless.
//   - Any other epoch mismatch with prior progress → resync: the client
//     saw a previous room instance and we can't map its seq onto ours.
function sendCatchup(room: SiteRoom, ws: WebSocket, epoch: string | null, lastSeq: number): void {
  const resolved = resolveCatchup(
    { epoch, lastSeq },
    { epoch: room.epoch, seq: room.seq, opLog: room.opLog },
  );
  // A tab-scoped session replays its own tab only, and a Viewer's without other people's ids, like the live relay.
  sendResolvedCatchup(room, FRAME_RULES, ws, resolved);
}

function refusesElementOp(
  room: SiteRoom,
  ws: WebSocket,
  msg: { op: unknown; ref?: unknown },
): boolean {
  const refused = room.elementGate(msg.op, msg.ref);
  if (refused) sendTo(room, ws, refused);
  return refused !== null;
}

// A tab-scoped session's op naming a main the site holds that its tab does not use
// (docs/specs/009-elements/components.md "Reads"): dropped, so no unscoped peer applies it and saves it into the tab,
// which would make the main the tab's and serve it to the scoped session. A main the site does not hold yet (one
// the sender is making, its PUT a moment behind) relays; the sender's own save keeps only its tab's mains
// (tab-put-route.ts). One indexed read, only for a scoped op that names a main.
function placesForeignMain(room: SiteRoom, tabScope: string | null, op: unknown): boolean {
  if (tabScope === null) return false;
  const ids = componentIdsNamedBy(op);
  if (ids.length === 0 || !room.storedSchema()) return false;
  const foreign = room.state.storage.sql
    .exec(
      `SELECT 1 AS hit FROM components
        WHERE id IN (SELECT value FROM json_each(?))
          AND id NOT IN (SELECT component_id FROM component_refs WHERE tab_id = ?)
        LIMIT 1`,
      JSON.stringify(ids),
      tabScope,
    )
    .toArray();
  return foreign.length > 0;
}

// A tab-scoped Editor's op naming a picture the site already knows (placed on another tab, or granted) that its tab
// does not place (docs/specs/009-elements/images.md "A tab-scoped writer places only its own pictures"): dropped, so
// no unscoped peer applies it and saves it into the tab, which would make the picture the tab's and serve it to the
// scoped link. The room knows no person, so it cannot tell the sender's own upload: an id the site does not know
// yet relays, and the sender's own save keeps it only if it is theirs (tab-put-route.ts). One indexed read, only for
// a scoped Editor's op that names a picture. A Participant's placement is left as it is.
function namesForeignPicture(
  room: SiteRoom,
  tabScope: string | null,
  role: unknown,
  op: unknown,
): boolean {
  if (tabScope === null || role !== 'edit') return false;
  const ids = imageIdsNamedByOp(op);
  if (ids.length === 0 || !room.storedSchema()) return false;
  return namesForeignImage(room.state.storage.sql, tabScope, ids);
}
