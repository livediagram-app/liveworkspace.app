import { describeLiveEmbedPictures } from '@liveworkspace/api-core/testing/embed-pictures-suite';
import { describeRoomAgents } from '@liveworkspace/api-core/testing/room-agents-suite';
import { describeRoomFanout } from '@liveworkspace/api-core/testing/room-fanout-suite';
import { describeRoomFacilitator } from '@liveworkspace/api-core/testing/room-facilitator-suite';
import { describeRoomOrder } from '@liveworkspace/api-core/testing/room-order-suite';
import { describeRoomRoles } from '@liveworkspace/api-core/testing/room-roles-suite';
import { describeRoomScope } from '@liveworkspace/api-core/testing/room-scope-suite';
import {
  roomKit,
  type FakeSocket,
  type FakeState,
  asWs,
  makeSocket,
  presence,
  sendFrame,
  storedPresence,
} from '@liveworkspace/api-core/testing/room-kit';
import { MAX_TAB_ID_LEN } from './document-room-rules';
import { describe, expect, it, vi } from 'vitest';
import {
  DOCUMENT_FORMAT,
  ROOM_FULL_CLOSE,
  ROOM_MAX_CONNECTIONS,
  ROOM_MAX_VIEW_ONLY,
  MUTATION_OP_KINDS,
  PRESENCE_OP_KINDS,
  ROOM_OP_KINDS,
  SYSTEM_OP_KINDS,
} from '@livediagram/api-schema';
import { VIEW_ONLY_TAG } from '@liveworkspace/index-app/room/sessions/sockets';
import type { RoomIncoming } from '@livediagram/api-schema';
import { DocumentRoom } from './document-room/document-room';
import type { Env } from './types';

// What the room sent a socket, read as the messages the room speaks.
const received = (ws: FakeSocket): RoomIncoming[] =>
  ws.sent.map((raw) => JSON.parse(raw) as RoomIncoming);
const receivedOf = <K extends RoomIncoming['kind']>(ws: FakeSocket, kind: K) =>
  received(ws).filter((m): m is Extract<RoomIncoming, { kind: K }> => m.kind === kind);

// A view-only ticket's socket (an MCP view), opened through the API token `apiToken` (or none), as room-grants.ts
// accepts it.
function acceptWatcher(
  room: DocumentRoom,
  ws: WebSocket,
  viewOnly: boolean,
  apiToken: string | null,
): void {
  room.acceptSession(
    ws,
    'view',
    false,
    null,
    null,
    null,
    null,
    null,
    null,
    null,
    null,
    null,
    null,
    viewOnly,
    apiToken,
  );
}

const kit = roomKit({
  item: 'document',
  makeRoom: (state, env) => new DocumentRoom(state as unknown as DurableObjectState, env as Env),
  seat: (session, ws, s) =>
    session.acceptSession(
      ws,
      s.role,
      s.isOwner,
      s.tabScope ?? null,
      s.shareCode ?? null,
      s.personTag ?? null,
      null,
      s.pairing ?? null,
      null,
      null,
      null,
      s.collabKey ?? null,
      s.reactionPerson ?? null,
      false,
      s.apiToken ?? null,
    ),
  namesFromHello: true,
  attachment: { isOwner: false },
});
const { newRoom, seedSession } = kit;

describeLiveEmbedPictures(kit);
// Its own tests pin each: `poll-answer` relays only once the room accepts it for a running poll, under the key the
// room chose (docs/specs/012-collaboration/vote-integrity.md), a reaction is taking part, and `follow` is the room's.
const EDITOR_ONLY = ['drag-preview', 'focus-here'];
const PARTICIPANT_PRESENCE_KINDS = ['reaction'];

describeRoomFanout(kit, {
  format: { format: DOCUMENT_FORMAT },
  keptAfterPurge: [],
  counted: 'Document',
  MAX_TAB_ID_LEN,
});
describeRoomRoles(kit, {
  kinds: { MUTATION_OP_KINDS, PRESENCE_OP_KINDS, ROOM_OP_KINDS, SYSTEM_OP_KINDS },
  withheld: [...EDITOR_ONLY, ...PARTICIPANT_PRESENCE_KINDS, 'poll-answer', 'follow'],
  audited: [EDITOR_ONLY],
  presenceBody: () => ({ x: 1, y: 2, pan: { x: 1, y: 2 }, zoom: 1 }),
  drawn: 'square',
});
describeRoomOrder(kit, { ledgerKeeps: 'answers', shape: 'square' });
describeRoomScope(kit, { workbenches: true, comments: true, knowsPictures: true });
describeRoomAgents(kit, {
  locks: {
    docs: 'docs/specs/007-editor/editor-app.md + docs/specs/012-collaboration/facilitator.md',
    by: 'facilitator',
  },
  viewersHold: true,
  components: false,
  shape: 'square',
});
describeRoomFacilitator(kit, { ROOM_MAX_CONNECTIONS, ROOM_FULL_CLOSE });

describe('DocumentRoom /broadcast endpoint', () => {
  it('sequences an `ordered` system op into the catch-up log (docs/specs/012-collaboration/qa-board.md)', async () => {
    const { room, state } = newRoom();
    const a = makeSocket();
    seedSession(state, a, presence('p-a', 'view'));
    const op = { kind: 'qa', tabId: 't', elementId: 'b', notes: [], rev: 1 };
    await room.fetch(
      new Request('https://room/broadcast', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ordered: true, op }),
      }),
    );
    expect(received(a)[0]).toMatchObject({
      kind: 'op',
      from: 'system',
      op,
      seq: 1,
      epoch: expect.any(String),
    });
    // A fresh client asking to catch up gets it replayed.
    const b = makeSocket();
    seedSession(state, b, presence('p-b', 'view'));
    room.webSocketMessage(b as never, JSON.stringify({ kind: 'sync', epoch: null, lastSeq: 0 }));
    expect(receivedOf(b, 'catchup')[0]?.ops).toEqual([{ from: 'system', seq: 1, op }]);
  });
});

describe('DocumentRoom op-role enforcement', () => {
  // Drive a fully-connected session (hello sent) at a given verified
  // role, returning a `sendOp` that pushes an op frame from it.
  function connect(room: DocumentRoom, id: string, role?: 'edit' | 'participate' | 'view') {
    const ws = makeSocket();
    room.acceptSession(asWs(ws), role);
    sendFrame(room, ws, { kind: 'hello', participant: { id, name: id, color: '#000' } });
    return {
      ws,
      sendOp: () => sendFrame(room, ws, { kind: 'op', op: { kind: 'move', id, x: 1 } }),
    };
  }

  function opsReceived(ws: FakeSocket): unknown[] {
    return receivedOf(ws, 'op');
  }

  // A reaction is taking part (docs/specs/013-workspace/share-roles.md): a Participant's, never a Viewer's.
  const PARTICIPANT_PRESENCE_KINDS = ['reaction'];
  for (const kind of PARTICIPANT_PRESENCE_KINDS) {
    it(`drops a '${kind}' from a Viewer and relays a Participant's`, () => {
      const { room } = newRoom();
      const editor = connect(room, 'editor', 'edit');
      const viewer = connect(room, 'viewer', 'view');
      const participant = connect(room, 'participant', 'participate');
      editor.ws.sent.length = 0;
      const op = { kind, tabId: 't', id: 'b1', text: 'hi', x: 1, y: 2 };
      sendFrame(room, viewer.ws, { kind: 'op', op });
      expect(opsReceived(editor.ws)).toHaveLength(0);
      sendFrame(room, participant.ws, { kind: 'op', op });
      expect(opsReceived(editor.ws)).toHaveLength(1);
    });
  }

  // Avatar mode moved to livehuddle (docs/specs/009-elements/retired-elements.md): an older editor's avatar ops are
  // dropped unread, never refused, and reach nobody.
  for (const kind of ['avatar', 'avatar-push', 'avatar-say']) {
    it(`drops a retired '${kind}' op from an editor without a word`, () => {
      const { room } = newRoom();
      const sender = connect(room, 'sender', 'edit');
      const peer = connect(room, 'peer', 'edit');
      sender.ws.sent.length = 0;
      peer.ws.sent.length = 0;
      sendFrame(room, sender.ws, {
        kind: 'op',
        op: { kind, tabId: 't', targetId: storedPresence(peer.ws)?.id, text: 'hi', x: 1, y: 2 },
      });
      expect(opsReceived(peer.ws)).toHaveLength(0);
      expect(sender.ws.sent).toEqual([]);
    });
  }

  // docs/specs/012-collaboration/bring-focus.md + share-roles.md: moving everyone's view runs the session.
  it("relays an editor's Bring Focus and drops a Viewer's and a Participant's", () => {
    const { room } = newRoom();
    const editor = connect(room, 'editor', 'edit');
    const viewer = connect(room, 'viewer', 'view');
    const participant = connect(room, 'participant', 'participate');
    const other = connect(room, 'other', 'edit');
    other.ws.sent.length = 0;
    const op = { kind: 'focus-here', tabId: 't', at: { x: 10, y: 20 }, zoom: 1 };

    sendFrame(room, viewer.ws, { kind: 'op', op });
    sendFrame(room, participant.ws, { kind: 'op', op });
    expect(opsReceived(other.ws)).toHaveLength(0);

    sendFrame(room, editor.ws, { kind: 'op', op });
    expect(opsReceived(other.ws)).toHaveLength(1);
  });

  // Live poll (docs/specs/012-collaboration/live-poll.md): a presenter polling an audience is the main use,
  // and audiences sit on view links — so answering must work at view role
  // while starting / ending a poll stays behind the edit gate.
  // A poll answer is a Participant's (docs/specs/013-workspace/share-roles.md); a Viewer's is dropped.
  it('relays a poll answer from a Participant, never from a Viewer', async () => {
    const { room } = newRoom();
    const editor = connect(room, 'editor', 'edit');
    const viewer = connect(room, 'participant', 'participate');
    const looker = connect(room, 'looker', 'view');
    sendFrame(room, editor.ws, {
      kind: 'op',
      op: {
        kind: 'poll-start',
        poll: {
          id: 'p1',
          question: 'Ok?',
          style: 'text',
          options: [],
          startedAt: 1,
          hostKey: 'h',
        },
      },
    });
    editor.ws.sent.length = 0;

    sendFrame(room, looker.ws, {
      kind: 'op',
      op: { kind: 'poll-answer', pollId: 'p1', value: 'No', key: 'lk', proof: 'other' },
    });
    sendFrame(room, viewer.ws, {
      kind: 'op',
      op: { kind: 'poll-answer', pollId: 'p1', value: 'Yes', key: 'vk', proof: 'secret' },
    });
    await room.pollAnswers;

    expect(opsReceived(editor.ws)).toHaveLength(1);
  });

  for (const kind of ['poll-start', 'poll-end'] as const) {
    it(`drops '${kind}' from a view-role session`, () => {
      const { room } = newRoom();
      const editor = connect(room, 'editor', 'edit');
      const viewer = connect(room, 'viewer', 'view');
      editor.ws.sent.length = 0;

      // An audience member can answer, but can't open a poll on the room
      // or tear down the host's.
      sendFrame(room, viewer.ws, { kind: 'op', op: { kind, pollId: 'p1' } });

      expect(opsReceived(editor.ws)).toHaveLength(0);
    });
  }

  it("never relays 'service-status' from a client socket, even at edit role", () => {
    // docs/specs/009-elements/live-status.md "A forged state": a peer could otherwise paint everyone's badges.
    const { room } = newRoom();
    const editor = connect(room, 'editor', 'edit');
    const victim = connect(room, 'victim', 'view');
    victim.ws.sent.length = 0;

    sendFrame(room, editor.ws, {
      kind: 'op',
      op: {
        kind: 'service-status',
        statuses: { 'https://status.example.com/': { state: 'up', checkedAt: 1 } },
      },
    });

    expect(opsReceived(victim.ws)).toHaveLength(0);
  });
});

// ── The facilitator baton (docs/specs/012-collaboration/facilitator.md) ──────────────────────────────────
//
// The room is the only thing that can arbitrate this, so these cover what
// only it can get wrong: who is told, who is told the TOKEN, and the one op
// it can enforce.

const frames = (ws: FakeSocket) => ws.sent.map((s) => JSON.parse(s) as Record<string, unknown>);

describe('DocumentRoom facilitator', () => {
  it('drops a poll from anybody but the holder, and relays the holder’s', () => {
    const { room, state } = newRoom();
    const a = makeSocket();
    const b = makeSocket();
    seedSession(state, a, presence('p-a', 'edit'));
    seedSession(state, b, presence('p-b', 'edit'));
    sendFrame(room, a, { kind: 'facilitator', action: 'claim' });

    sendFrame(room, b, { kind: 'op', op: { kind: 'poll-start', poll: { id: 'q1' } } });
    expect(frames(a).some((f) => f.kind === 'op')).toBe(false);

    sendFrame(room, a, { kind: 'op', op: { kind: 'poll-start', poll: { id: 'q1' } } });
    expect(frames(b).some((f) => f.kind === 'op')).toBe(true);
  });

  it('stops refusing polls once a lapsed baton is read again', async () => {
    const { room, state } = newRoom();
    const a = makeSocket();
    const b = makeSocket();
    seedSession(state, a, presence('p-a', 'edit'));
    seedSession(state, b, presence('p-b', 'edit'));
    sendFrame(room, a, { kind: 'facilitator', action: 'claim' });
    room.webSocketClose(asWs(a));

    vi.setSystemTime(new Date(Date.now() + 91_000));
    sendFrame(room, b, { kind: 'op', op: { kind: 'poll-start', poll: { id: 'q1' } } });
    expect(room.facilitator.holder).toBeNull();
    vi.useRealTimers();
  });
});

describe('DocumentRoom collaboration ledger (docs/specs/012-collaboration/collab-race-hardening.md phase 3)', () => {
  // An editor answers only under the collab key pinned on its session (docs/specs/013-workspace/share-roles.md
  // "The collab key"), so each answering person is an editor of their own.
  const A = 'a'.repeat(32);
  const B = 'b'.repeat(32);
  function editor(room: DocumentRoom, key = A) {
    const ws = makeSocket();
    room.acceptSession(
      asWs(ws),
      'edit',
      false,
      null,
      null,
      null,
      null,
      null,
      null,
      null,
      null,
      key,
    );
    sendFrame(room, ws, { kind: 'hello', participant: { id: 'e', name: 'E', color: '#000' } });
    return ws;
  }
  const answer = (participantId: string) => ({
    kind: 'op',
    op: {
      kind: 'el-delta',
      tabId: 't1',
      elementId: 'card',
      delta: { kind: 'response', participantId, value: 'done', at: 1 },
    },
  });
  const ledger = async (room: DocumentRoom, epoch = room.epoch) =>
    (await room.fetch(new Request(`https://room/ledger?tab=t1&epoch=${epoch}`))).json();

  it('records each answer with the seq it took, and serves the tab ledger', async () => {
    const { room } = newRoom();
    sendFrame(room, editor(room, A), answer(A));
    sendFrame(room, editor(room, B), answer(B));
    const body = (await ledger(room)) as {
      elements: Record<string, { responses: Record<string, { seq: number }> }>;
    };
    expect(body.elements.card!.responses[A]!.seq).toBe(1);
    expect(body.elements.card!.responses[B]!.seq).toBe(2);
  });

  // A copied key buys nothing (docs/specs/013-workspace/share-roles.md "The collab key"): an editor's answer in
  // another's name is dropped before the ledger or any peer hears it.
  it("drops an editor's answer under someone else's key", async () => {
    const { room } = newRoom();
    const peer = editor(room, B);
    peer.sent.length = 0;
    sendFrame(room, editor(room, A), answer(B));
    expect(room.seq).toBe(0);
    expect(receivedOf(peer, 'op')).toHaveLength(0);
    expect(await ledger(room)).toEqual({ elements: {} });
  });

  // liveworkspace/docs/specs/002-architecture/architecture.md "A room's collaboration ledger".
  const DAY = 24 * 60 * 60 * 1000;

  // A woken room whose daily upkeep is due, `days` on.
  async function upkeepAfter(state: FakeState, days: number) {
    vi.setSystemTime(Date.now() + days * DAY);
    state.store.set('maintenance-at', Date.now() - 1);
    const woken = new DocumentRoom(state as unknown as DurableObjectState);
    await state.gate;
    vi.spyOn(console, 'info').mockImplementation(() => {});
    await woken.alarm();
    return woken;
  }

  it('keeps the dots through the upkeep while it cannot tell the tab is gone', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      const { state } = newRoom();
      const old = { seq: 1, at: Date.now() };
      state.store.set('ledger:t1:vote', {
        round: 'r1',
        votes: { e1: ['a'] },
        seq: 1,
        ledgerStamp: old,
      });
      state.store.set('ledger:t1:el:card', { ticks: {}, ledgerStamp: old });
      await upkeepAfter(state, 40);
      expect(state.store.has('ledger:t1:vote')).toBe(true);
      expect(state.store.has('ledger:t1:el:card')).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('DocumentRoom live poll (docs/specs/012-collaboration/collab-race-hardening.md)', () => {
  const pollOp = (id: string, startedAt = 1) => ({
    kind: 'op',
    op: {
      kind: 'poll-start',
      poll: { id, question: 'Lunch?', style: 'text', options: [], startedAt, hostKey: 'host' },
    },
  });
  function join(room: DocumentRoom, id: string, role: 'edit' | 'participate' | 'view' = 'edit') {
    const ws = makeSocket();
    room.acceptSession(asWs(ws), role);
    sendFrame(room, ws, { kind: 'hello', participant: { id, name: id, color: '#000' } });
    return ws;
  }
  const ops = (ws: FakeSocket) => receivedOf(ws, 'op').map((m) => m.op);

  it('replays the running poll and every answer to a late joiner', async () => {
    const { room } = newRoom();
    const host = join(room, 'h');
    // A Participant answers (docs/specs/013-workspace/share-roles.md: a Viewer only looks).
    const viewer = join(room, 'v', 'participate');
    sendFrame(room, host, pollOp('p1'));
    sendFrame(room, viewer, {
      kind: 'op',
      op: { kind: 'poll-answer', pollId: 'p1', value: 'pizza', key: 'viewer-key', proof: 's1' },
    });
    await room.pollAnswers;
    const late = join(room, 'late');
    expect(ops(late)).toEqual([
      expect.objectContaining({ kind: 'poll-start', poll: expect.objectContaining({ id: 'p1' }) }),
      { kind: 'poll-answer', pollId: 'p1', value: 'pizza', key: 'viewer-key' },
    ]);
  });

  it('a re-answer under the same key replaces the first, in the order sent', async () => {
    const { room } = newRoom();
    const host = join(room, 'h');
    sendFrame(room, host, pollOp('p1'));
    for (const value of ['pizza', 'sushi']) {
      sendFrame(room, host, {
        kind: 'op',
        op: { kind: 'poll-answer', pollId: 'p1', value, key: 'k', proof: 'secret' },
      });
    }
    await room.pollAnswers;
    expect(room.poll.state?.answers).toEqual({ k: 'sushi' });
  });

  // docs/specs/012-collaboration/vote-integrity.md: the room decides who an answer belongs to.
  describe('vote integrity', () => {
    const answer = (value: string, key?: string, proof?: string) => ({
      kind: 'op',
      op: {
        kind: 'poll-answer',
        pollId: 'p1',
        value,
        ...(key ? { key } : {}),
        ...(proof ? { proof } : {}),
      },
    });
    function joinAs(
      room: DocumentRoom,
      id: string,
      opts: { personTag?: string; networkTag?: string; collabKey?: string } = {},
    ) {
      const ws = makeSocket();
      room.acceptSession(
        asWs(ws),
        'participate',
        false,
        null,
        null,
        opts.personTag ?? null,
        opts.networkTag ?? 'net-a',
        null,
        null,
        null,
        null,
        opts.collabKey ?? null,
      );
      sendFrame(room, ws, { kind: 'hello', participant: { id, name: id, color: '#000' } });
      return ws;
    }
    const presenceOf = (ws: FakeSocket) => storedPresence(ws)!.id;

    it('never relays the proof, and relays the answer under the key the room chose', async () => {
      const { room } = newRoom();
      const host = join(room, 'h');
      sendFrame(room, host, pollOp('p1'));
      const viewer = joinAs(room, 'v');
      host.sent.length = 0;
      sendFrame(room, viewer, answer('pizza', 'vk', 'secret'));
      await room.pollAnswers;
      expect(ops(host)).toEqual([{ kind: 'poll-answer', pollId: 'p1', value: 'pizza', key: 'vk' }]);
      expect(JSON.stringify(host.sent)).not.toContain('secret');
      expect(JSON.stringify(room.poll.state)).not.toContain('secret');
    });

    it("will not let another browser change an answer under somebody else's key", async () => {
      const { room } = newRoom();
      const host = join(room, 'h');
      sendFrame(room, host, pollOp('p1'));
      const victim = joinAs(room, 'victim');
      sendFrame(room, victim, answer('pizza', 'victim-key', 'victim-secret'));
      await room.pollAnswers;
      const attacker = joinAs(room, 'attacker');
      host.sent.length = 0;
      sendFrame(room, attacker, answer('sushi', 'victim-key', 'a-guess'));
      await room.pollAnswers;
      // The victim's answer stands; the attacker's counts once, under its own presence id.
      expect(room.poll.state?.answers['victim-key']).toBe('pizza');
      expect(room.poll.state?.answers[presenceOf(attacker)]).toBe('sushi');
      expect(ops(host)).toEqual([
        { kind: 'poll-answer', pollId: 'p1', value: 'sushi', key: presenceOf(attacker) },
      ]);
    });

    it('lets the same browser re-answer after a reconnect, with its secret', async () => {
      const { room } = newRoom();
      const host = join(room, 'h');
      sendFrame(room, host, pollOp('p1'));
      sendFrame(room, joinAs(room, 'first-socket'), answer('pizza', 'k', 'mine'));
      sendFrame(room, joinAs(room, 'second-socket'), answer('sushi', 'k', 'mine'));
      await room.pollAnswers;
      expect(room.poll.state?.answers).toEqual({ k: 'sushi' });
    });

    it('refuses a second key from the same socket, and relays nothing for it', async () => {
      const { room } = newRoom();
      const host = join(room, 'h');
      sendFrame(room, host, pollOp('p1'));
      const viewer = joinAs(room, 'v');
      sendFrame(room, viewer, answer('pizza', 'k1', 's1'));
      await room.pollAnswers;
      host.sent.length = 0;
      sendFrame(room, viewer, answer('sushi', 'k2', 's2'));
      await room.pollAnswers;
      expect(room.poll.state?.answers).toEqual({ k1: 'pizza' });
      expect(ops(host)).toEqual([]);
    });

    it("caps one network's answers, and lets an answer already in change", async () => {
      const { room } = newRoom();
      const host = join(room, 'h');
      sendFrame(room, host, pollOp('p1'));
      for (let i = 0; i < 100; i++)
        sendFrame(room, joinAs(room, `g${i}`), answer('pizza', `k${i}`, `s${i}`));
      await room.pollAnswers;
      sendFrame(room, joinAs(room, 'one-too-many'), answer('pizza', 'k100', 's100'));
      sendFrame(
        room,
        joinAs(room, 'other-network', { networkTag: 'net-b' }),
        answer('pizza', 'kb', 'sb'),
      );
      sendFrame(room, joinAs(room, 'g0-again'), answer('sushi', 'k0', 's0'));
      await room.pollAnswers;
      const answers = room.poll.state!.answers;
      expect(Object.keys(answers)).toHaveLength(101);
      expect(answers['k100']).toBeUndefined();
      expect(answers['kb']).toBe('pizza');
      expect(answers['k0']).toBe('sushi');
    });

    // Under the session's collab key, never the one the frame claims (docs/specs/013-workspace/share-roles.md
    // "The collab key"), so the answer reads as the person's own on every device.
    it('gives an account one answer per poll under its collab key, from any of its sessions', async () => {
      const ACCT = 'c'.repeat(32);
      const { room } = newRoom();
      const host = join(room, 'h');
      sendFrame(room, host, pollOp('p1'));
      sendFrame(
        room,
        joinAs(room, 'laptop', { personTag: 'acct', collabKey: ACCT }),
        answer('pizza', 'laptop-key', 'l'),
      );
      await room.pollAnswers;
      host.sent.length = 0;
      sendFrame(
        room,
        joinAs(room, 'phone', { personTag: 'acct', collabKey: ACCT }),
        answer('sushi', 'phone-key', 'p'),
      );
      await room.pollAnswers;
      expect(room.poll.state?.answers).toEqual({ [ACCT]: 'sushi' });
      expect(ops(host)).toEqual([{ kind: 'poll-answer', pollId: 'p1', value: 'sushi', key: ACCT }]);
    });

    it("does not let an account take a guest's key", async () => {
      const { room } = newRoom();
      const host = join(room, 'h');
      sendFrame(room, host, pollOp('p1'));
      sendFrame(room, joinAs(room, 'guest'), answer('pizza', 'guest-key', 'g'));
      const ACCT = 'c'.repeat(32);
      const account = joinAs(room, 'acct', { personTag: 'acct', collabKey: ACCT });
      sendFrame(room, account, answer('sushi', 'guest-key', 'x'));
      await room.pollAnswers;
      expect(room.poll.state?.answers['guest-key']).toBe('pizza');
      expect(room.poll.state?.answers[ACCT]).toBe('sushi');
    });

    // A session with no identity is told a new collab key on every socket, so the proof is what keeps its answer one.
    it("keeps a browser's one answer under the key its proof first claimed, across a reconnect's new key", async () => {
      const { room } = newRoom();
      const host = join(room, 'h');
      sendFrame(room, host, pollOp('p1'));
      sendFrame(room, joinAs(room, 'first-socket'), answer('pizza', 'minted-1', 'secret'));
      sendFrame(room, joinAs(room, 'second-socket'), answer('sushi', 'minted-2', 'secret'));
      await room.pollAnswers;
      expect(room.poll.state?.answers).toEqual({ 'minted-1': 'sushi' });
    });

    it('keys an old client with no proof on its own presence id, which nobody else can claim', async () => {
      const { room } = newRoom();
      const host = join(room, 'h');
      sendFrame(room, host, pollOp('p1'));
      const old = joinAs(room, 'old');
      sendFrame(room, old, answer('pizza', 'claimed-key'));
      await room.pollAnswers;
      expect(room.poll.state?.answers).toEqual({ [presenceOf(old)]: 'pizza' });
      const squatter = joinAs(room, 'squatter');
      sendFrame(room, squatter, answer('sushi', presenceOf(old), 'sq'));
      await room.pollAnswers;
      expect(room.poll.state?.answers[presenceOf(old)]).toBe('pizza');
    });

    it('drops an answer to a poll the room is not running', async () => {
      const { room } = newRoom();
      const host = join(room, 'h');
      const viewer = joinAs(room, 'v');
      host.sent.length = 0;
      sendFrame(room, viewer, answer('pizza', 'k', 's'));
      await room.pollAnswers;
      expect(ops(host)).toEqual([]);
    });
  });

  it('forgets the poll when it ends, and keeps the newer of two starts', () => {
    const { room } = newRoom();
    const host = join(room, 'h');
    sendFrame(room, host, pollOp('late', 9));
    sendFrame(room, host, pollOp('early', 3));
    expect(room.poll.state?.poll.id).toBe('late');
    sendFrame(room, host, { kind: 'op', op: { kind: 'poll-end', pollId: 'late' } });
    expect(room.poll.state).toBeNull();
    expect(ops(join(room, 'next'))).toEqual([]);
  });
});

// docs/specs/013-workspace/tab-scoped-share-links.md, Realtime. A session admitted on a link scoped to tab
// t2 receives nothing about t1, can't change t1, and is shut out when its
// link is revoked or rescoped.
describe('DocumentRoom tab-scoped sessions', () => {
  // docs/specs/015-api/api.md "Access changes end the sessions they affect": the api's internal
  // /close-sessions ends only the matched sessions, with 4005, and broadcasts nothing.
  // docs/specs/015-api/public-api-and-tokens.md "Revoking a token": the sockets its room tickets opened, only.
  it("closes a revoked token's sockets, and leaves another token's and a person's open", async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const TOKEN = '9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d';
    const OTHER = '00000000-0000-4000-8000-000000000000';
    const { room } = newRoom();
    const sockets = [makeSocket(), makeSocket(), makeSocket()].map((ws) => {
      const closable = ws as FakeSocket & { closed?: [number, string] };
      (closable as unknown as { close: (c: number, r: string) => void }).close = (c, r) => {
        closable.closed = [c, r];
      };
      return closable;
    });
    const [revoked, other, person] = sockets as [
      (typeof sockets)[0],
      (typeof sockets)[0],
      (typeof sockets)[0],
    ];
    acceptWatcher(room, asWs(revoked), true, TOKEN);
    acceptWatcher(room, asWs(other), true, OTHER);
    room.acceptSession(asWs(person), 'edit');
    const res = await room.fetch(
      new Request('https://room/close-sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ match: 'token', tokenId: TOKEN }),
      }),
    );
    expect(res.status).toBe(204);
    expect(revoked.closed).toEqual([4005, 'access-changed']);
    expect(other.closed).toBeUndefined();
    expect(person.closed).toBeUndefined();
  });
});

// Agent changesets (docs/specs/024-agents/agent-changesets.md "What the room does").
describe('DocumentRoom and agent changesets', () => {
  function join(
    room: DocumentRoom,
    id: string,
    personTag: string | null = null,
    role: 'edit' | 'view' = 'edit',
  ) {
    const ws = makeSocket();
    room.acceptSession(asWs(ws), role, false, null, null, personTag);
    sendFrame(room, ws, { kind: 'hello', participant: { id, name: `Name ${id}`, color: '#abc' } });
    ws.sent.length = 0;
    return ws;
  }

  const mutation = (op: unknown) =>
    new Request('https://room/mutation', { method: 'POST', body: JSON.stringify({ op }) });

  // docs/specs/012-collaboration/presentation-mode.md "Slides an agent appends".
  it('sequences the slides an agent appended to the deck, and never relays them from a client', async () => {
    const { room } = newRoom();
    const peer = join(room, 'p');
    const op = { kind: 'deck-slides', slides: [{ id: 's1', tabId: 't1', elementIds: ['a'] }] };
    expect((await room.fetch(mutation(op))).status).toBe(204);
    expect(received(peer).at(-1)).toMatchObject({ from: 'system', op, seq: 1 });
    const sender = join(room, 's');
    peer.sent.length = 0;
    sendFrame(room, sender, { kind: 'op', op });
    expect(peer.sent).toEqual([]);
  });
});

// docs/specs/015-api/api.md "A room holds at most 100 connections".
describe('DocumentRoom capacity', () => {
  const upgrade = () => {
    const server = { accept: vi.fn(), close: vi.fn() };
    return { server, ws: server as unknown as WebSocket };
  };

  // docs/specs/015-api/api.md "A room holds at most 100 connections": a view-only ticket's socket (an MCP view)
  // takes no person's seat, and the views have a cap of their own.
  const seedView = (state: FakeState) => {
    const ws = makeSocket();
    state.acceptWebSocket(asWs(ws), [VIEW_ONLY_TAG]);
  };

  it('still admits a view to a room full of people', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { room, state } = newRoom();
    for (let i = 0; i < ROOM_MAX_CONNECTIONS; i++) seedSession(state, makeSocket(), null);
    expect(room.turnAwayIfFull(upgrade().ws)).toBe(true);
    const view = upgrade();
    expect(room.turnAwayIfFull(view.ws, true)).toBe(false);
    expect(view.server.close).not.toHaveBeenCalled();
  });

  it('never lets views fill the room, and turns away the view past their own cap', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { room, state } = newRoom();
    for (let i = 0; i < ROOM_MAX_VIEW_ONLY - 1; i++) seedView(state);
    // A person still joins beside the views.
    expect(room.turnAwayIfFull(upgrade().ws)).toBe(false);
    expect(room.turnAwayIfFull(upgrade().ws, true)).toBe(false);
    seedView(state);
    const over = upgrade();
    expect(room.turnAwayIfFull(over.ws, true)).toBe(true);
    expect(over.server.close).toHaveBeenCalledWith(ROOM_FULL_CLOSE, 'room-full');
    // People fill their 100 seats with 50 views beside them.
    for (let i = 0; i < ROOM_MAX_CONNECTIONS - 1; i++) seedSession(state, makeSocket(), null);
    expect(room.turnAwayIfFull(upgrade().ws)).toBe(false);
    seedSession(state, makeSocket(), null);
    expect(room.turnAwayIfFull(upgrade().ws)).toBe(true);
  });

  it('marks a view-only socket so its room counts it apart', () => {
    const { room, state } = newRoom();
    const view = makeSocket();
    const person = makeSocket();
    acceptWatcher(room, asWs(view), true, null);
    room.acceptSession(asWs(person), 'edit');
    expect(state.getWebSockets(VIEW_ONLY_TAG)).toEqual([asWs(view)]);
    expect(view.attachment).toMatchObject({ viewOnly: true });
    expect(person.attachment).not.toHaveProperty('viewOnly');
  });
});

// docs/specs/013-workspace/trash.md "Open editors": a canvas moved to the Trash anywhere (the api, MCP delete_document,
// the Explorer) tells its room through the index's standing push, and the room ends every session at once.
describe('DocumentRoom trashed', () => {
  const closable = () => {
    const ws = makeSocket() as FakeSocket & { closed?: [number, string] };
    (ws as unknown as { close: (code: number, reason: string) => void }).close = (code, reason) => {
      ws.closed = [code, reason];
    };
    return ws;
  };

  it('sends document-trashed to every session, then closes each with 4004', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const { room, state } = newRoom();
    const editor = closable();
    const view = closable();
    seedSession(state, editor, presence('p-a', 'edit'));
    seedSession(state, view, null);

    expect(await room.trashed('doc-1')).toBe(2);

    for (const ws of [editor, view]) {
      expect(received(ws).at(-1)).toMatchObject({
        kind: 'op',
        from: 'system',
        op: { kind: 'document-trashed' },
      });
      expect(ws.closed).toEqual([4004, 'document-trashed']);
    }
  });

  it('keeps nothing, so a restored canvas opens its room as before', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const { room, state } = newRoom();
    expect(await room.trashed('doc-1')).toBe(0);
    const ws = makeSocket();
    room.acceptSession(asWs(ws), 'edit');
    expect(state.getWebSockets()).toEqual([asWs(ws)]);
  });
});
