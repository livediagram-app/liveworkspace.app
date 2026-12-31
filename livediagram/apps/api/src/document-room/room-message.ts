import {
  DOCUMENT_FORMAT,
  isRoomOpRef,
  parseBuildId,
  MAX_SELECTION_IDS,
} from '@livediagram/api-schema';
import { imageIdsNamedByOp, namesForeignImage } from '@liveworkspace/api-kit/image-refs';
import { opForTheWire, stampCommentAuthor } from '@livediagram/document';
import { helloChangesRoster } from '@liveworkspace/api-kit/room-roster';
import { sendCatchup as sendResolvedCatchup } from '@liveworkspace/index-app/room/sessions/order';
import { noteFollow } from '@liveworkspace/index-app/room/sessions/presence';
import { admitFrame, helloPresence, MAX_TAB_ID_LEN, resolveCatchup } from '../document-room-rules';
import { scopedTabOp } from '../room-scope';
import { gateClientOp } from '../room-op-gate';
import { selectionFromOp } from '@liveworkspace/api-core/room-selections';
import type { SessionAttachment } from '../room-session';
import type { ClientMessage } from '../types';
import { storedTabName } from './room-content-state';
import { notePollEnded, relayPollAnswer } from './room-qa-poll';
import { frameRules, relaySessionOf } from './room-sockets';
import type { DocumentRoom } from './document-room';
import { frameCapFor, frameChars } from '@liveworkspace/api-kit/participant-pending';
import { parseRoomFrame } from '@liveworkspace/api-kit/room-frame';

// One inbound frame and what it asks of the room (document-room.ts webSocketMessage): the hello, a sync, a
// facilitator message, and every op, gated, relayed or sequenced. Each function takes the room it acts for.

// Max ops a single session may broadcast per 1s window. Far above any
// legit client (cursor / laser broadcasts are throttled to a few dozen
// per second), so this only ever bites a flood.
const OP_RATE_CAP = 240;

// Length clamp on the tab id we persist into the attachment from hello /
// tab-focus frames. Real tab ids are UUIDs (36 chars); the clamp only
// exists so a hostile frame can't balloon the attachment (see the size
// note on SessionAttachment). MAX_TAB_ID_LEN comes from ../document-room-rules,
// which owns the clamp it applies to a hello frame's tabId.

// Hibernation event handler: one inbound frame from one socket. The DO
// may have just been re-materialized from cold: everything this needs
// beyond flood control comes from the socket's attachment.
export function roomMessage(
  room: DocumentRoom,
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
  // admitFrame in document-room-rules; this is the socket plumbing.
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
    // A changed name, colour or picture over the open socket (liveworkspace/docs/specs/003-accounts/accounts.md
    // "Profiles", "A change reaches the room at once"; Work Tracker 1221): the hello rules again, keeping the tabs this
    // session is on, then a fresh roster so everyone already here sees it. Not a join, so none of the join's side
    // effects run; before hello there is nothing to update, and one that changes nothing on the roster sends nothing.
    const before = session.presence;
    if (!before) return;
    const next = helloPresence(msg.participant, session);
    if (before.tabId !== undefined) next.tabId = before.tabId;
    if (before.besideTabId !== undefined) next.besideTabId = before.besideTabId;
    if (!helloChangesRoster(before, next)) return;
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
    const batches = (msg as { batches?: unknown }).batches === true;
    const hello = { ...session, presence, batches } satisfies SessionAttachment;
    ws.serializeAttachment(hello);
    room.presenceRelay.noteSession(ws, relaySessionOf(hello));
    // The session's own collab key, to its socket alone (docs/specs/013-workspace/share-roles.md "The collab
    // key"): its editor records its answers and reactions under it from now on.
    if (presence.key) room.sendTo(ws, { kind: 'collab-key', key: presence.key });
    // Where the ordered stream stands as this session joins, so a later
    // reconnect asks for what came after it, not for the whole log.
    room.sendTo(ws, { kind: 'cursor', epoch: room.epoch, seq: room.seq });
    // The server's document format number (docs/specs/016-platform/new-version-prompt.md): an editor
    // older than it offers a reload. With the live build id (docs/specs/016-platform/stale-builds.md).
    const build = parseBuildId(room.roomEnv?.BUILD_ID);
    room.sendTo(ws, { kind: 'format', format: DOCUMENT_FORMAT, ...(build ? { build } : {}) });
    // The running poll, and every answer so far (docs/specs/012-collaboration/collab-race-hardening.md).
    for (const op of room.poll.replayOps()) room.sendTo(ws, { kind: 'op', from: 'system', op });
    // The live status of the URLs bound on the tabs it may see (docs/specs/009-elements/live-status.md).
    room.serviceStatus.join(ws);
    // A repeat hello that changes nothing on the roster sends nobody a new one, so one socket cannot make the
    // room rebuild every roster at the frame-rate cap. Nobody new is present either, so no multiplayer note.
    if (helloChangesRoster(session.presence, presence)) {
      room.broadcastPresence();
      room.noteMultiplayer();
    }
    room.baton.welcome(ws, session, presence.id, msg.facilitatorToken);
    return;
  }
  if (msg.kind === 'facilitator') {
    room.baton.handle(msg, session);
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
    // Kept in GitHub (docs/specs/027-repositories/github-diagrams.md "Read only, on the server"): only its holder's
    // socket changes it; a reaction is part of a comment, so anyone who may comment still makes one.
    const kept = room.keep.get() !== null && !room.github.holdsSocket(session.personTag);
    if (kept) {
      if (gate.kind === 'participant-content') return;
      if (!gate.presence && !isCommentReaction(msg.op)) return;
      if (isDragPreview(msg.op)) return;
    } else if (session.personTag && room.keep.get()) room.github.active();
    if (gate.kind === 'participant-content') {
      void room.participantWrites.applyContentOp(
        {
          ws,
          chars: frameChars(message),
          presenceId: sender.id,
          documentId: session.documentId ?? null,
          adderKey: session.adderKey ?? null,
        },
        msg.op,
        msg.ref,
      );
      return;
    }
    if (namesForeignPicture(room, session.tabScope ?? null, sender.role, msg.op)) return;
    // An Editor's element op the validator refuses goes nowhere; its sender alone hears why
    // (docs/specs/012-collaboration/realtime-conflict-resolution.md "An invalid element").
    if (!gate.presence && refusesElementOp(room, ws, msg)) return;
    if (gate.participantAnswers || (kept && !gate.presence)) {
      room.participantWrites.scheduleAnswers(
        session.documentId ?? null,
        (msg.op as { tabId?: unknown }).tabId,
      );
    }
    const opKind = (msg.op as { kind?: unknown } | null | undefined)?.kind;
    const isPresenceOp = gate.presence;
    // Running the session belongs to whoever holds the baton (docs/specs/012-collaboration/facilitator.md).
    // Only these two ops can be enforced here: a poll start / end is its own
    // kind, while the timer and the dot vote ride the same `tab` /
    // `tab-meta` ops as every shape move, so telling them apart would mean
    // inspecting payloads for no gain against somebody who can already save
    // the whole document over REST. Those stay a client-side rule, which is
    // what docs/specs/012-collaboration/facilitator.md says out loud: who is driving, not who is allowed.
    if (opKind === 'poll-start' || opKind === 'poll-end') {
      if (!room.baton.mayRun(sender.id)) return;
    }
    // Remember the sender's current tab so a future joiner learns it
    // from the presence list (tab-focus ops only fire on a switch, so
    // they're invisible to anyone who joins afterwards). Persisted to
    // the attachment: in-memory-only would forget everyone's tab on
    // the next hibernation and mis-place peers for every later joiner.
    // The live relay below still drives real-time updates for peers
    // already connected.
    // Every selection is noted for the api's held check, whatever the role
    // (docs/specs/024-agents/agent-changesets.md "Held elements"). The DO's output gate holds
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
        const moved = { ...session, presence: sender } satisfies SessionAttachment;
        ws.serializeAttachment(moved);
        room.presenceRelay.noteSession(ws, relaySessionOf(moved));
        room.presenceRelay.catchUp(ws, sender.id);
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
      // The room decides who an answer belongs to, and relays only what it accepted, under the key it chose
      // (docs/specs/012-collaboration/vote-integrity.md): the sender's proof never leaves the room.
      // Chained, so answers apply in the order they arrived even though each one is hashed first: a quick change
      // of mind must not lose to the answer it replaced.
      if (opKind === 'poll-answer') {
        const op = msg.op;
        room.pollAnswers = room.pollAnswers
          .then(() => relayPollAnswer(room, ws, op))
          .catch(() => {});
        return;
      }
      if (room.presenceRelay.relay(ws, sender.id, msg.op)) return;
      room.broadcast({ kind: 'op', from: sender.id, op: msg.op }, ws);
    } else {
      // No comment author id leaves the room, whatever a client sent: it is
      // the author's owner id, a guest's credential. And a posted comment
      // carries the name of the session that sent it, the one on its
      // cursor, not whatever the frame claimed (docs/specs/012-collaboration/collab-race-hardening.md).
      // A scoped session's whole-tab op goes out under the stored name: it may not rename its tab
      // (docs/specs/013-workspace/tab-scoped-share-links.md "No rename from a scoped session").
      const scoped = scopedTabOp(msg.op, session.tabScope ?? null, (tabId) =>
        storedTabName(room, tabId),
      );
      const op = stampCommentAuthor(opForTheWire(scoped), sender, session.reactionPerson ?? null);
      const seq = room.sequenceMutation(sender.id, op, ws);
      // The relay skips the sender, so tell it the seq its op took: its own
      // ops are already applied, and a reconnect must not replay them. The
      // op's `ref` comes back with it, so a save waiting on this op knows the
      // ledger has it (docs/specs/012-collaboration/collab-race-hardening.md phase 6).
      const ref = isRoomOpRef(msg.ref) ? { ref: msg.ref } : {};
      room.sendTo(ws, { kind: 'cursor', epoch: room.epoch, seq, ...ref });
      // Poll Ended (docs/specs/013-workspace/automations.md): the tally, read before the room lets the poll go.
      if (opKind === 'poll-end') notePollEnded(room, op, session, sender);
      if (opKind === 'poll-start' || opKind === 'poll-end') room.poll.noteLifecycle(op);
    }
  }
}

const kindOf = (op: unknown): unknown => (op as { kind?: unknown } | null)?.kind;
const isDragPreview = (op: unknown): boolean => kindOf(op) === 'drag-preview';
const isCommentReaction = (op: unknown): boolean =>
  kindOf(op) === 'el-delta' && kindOf((op as { delta?: unknown }).delta) === 'comment-react';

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
function sendCatchup(
  room: DocumentRoom,
  ws: WebSocket,
  epoch: string | null,
  lastSeq: number,
): void {
  const resolved = resolveCatchup(
    { epoch, lastSeq },
    { epoch: room.epoch, seq: room.seq, opLog: room.opLog },
  );
  // A tab-scoped session replays its own tab only, and a Viewer's without other people's ids, like the live relay.
  sendResolvedCatchup(room, frameRules(room), ws, resolved);
}

// The element gate (the room's `elementGate`): answers a refused op to its sender alone.
function refusesElementOp(
  room: DocumentRoom,
  ws: WebSocket,
  msg: { op: unknown; ref?: unknown },
): boolean {
  const refused = room.elementGate(msg.op, msg.ref);
  if (refused) room.sendTo(ws, refused);
  return refused !== null;
}

// A tab-scoped Editor's op naming a picture the document already knows (placed on another tab, or granted) that its tab
// does not place (docs/specs/009-elements/images.md "A tab-scoped writer places only its own pictures"): dropped, so
// no unscoped peer applies it and saves it into the tab, which would make the picture the tab's and serve it to the
// scoped link. The room knows no person, so it cannot tell the sender's own upload: an id the document does not know
// yet relays, and the sender's own save keeps it only if it is theirs (tab-put-route.ts). One indexed read, only for
// a scoped Editor's op that names a picture. A Participant's placement is left as it is.
function namesForeignPicture(
  room: DocumentRoom,
  tabScope: string | null,
  role: unknown,
  op: unknown,
): boolean {
  if (tabScope === null || role !== 'edit') return false;
  const ids = imageIdsNamedByOp(op);
  if (ids.length === 0 || !room.hasSchema()) return false;
  return namesForeignImage(room.state.storage.sql, tabScope, ids);
}
