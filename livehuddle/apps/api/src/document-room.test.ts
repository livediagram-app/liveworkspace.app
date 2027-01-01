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
  GAME_EVENT_CAP,
  GAME_EVENT_WINDOW_MS,
  ROOM_FULL_CLOSE,
  ROOM_MAX_CONNECTIONS,
  MUTATION_OP_KINDS,
  PRESENCE_OP_KINDS,
  ROOM_OP_KINDS,
  SYSTEM_OP_KINDS,
} from '@livehuddle/api-schema';
import type { RoomIncoming } from '@livehuddle/api-schema';
import { DocumentRoom } from './document-room/document-room';
import type { Env } from './types';

// What the room sent a socket, read as the messages the room speaks.
const received = (ws: FakeSocket): RoomIncoming[] =>
  ws.sent.map((raw) => JSON.parse(raw) as RoomIncoming);
const receivedOf = <K extends RoomIncoming['kind']>(ws: FakeSocket, kind: K) =>
  received(ws).filter((m): m is Extract<RoomIncoming, { kind: K }> => m.kind === kind);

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
      null,
      null,
      s.collabKey ?? null,
      s.reactionPerson ?? null,
      s.name ?? null,
      false,
      s.apiToken ?? null,
    ),
  namesFromHello: false,
  attachment: { isOwner: false },
});
const { newRoom, scopedSession } = kit;

describeLiveEmbedPictures(kit);
// Each is pinned in its own case below: sent to one session alone, an Editor's, the room's to decide (`calls-check` in
// document-room-fanout.test.ts, `call-session` in document-room-calls.test.ts), or taking part, a Participant's too.
const ADDRESSED = [
  'avatar-push',
  'avatar-let-speak',
  'call-stop-share',
  'avatar-knock-answer',
  'meeting-invite-answer',
];
const EDITOR_ONLY = ['drag-preview', 'focus-here'];
const ROOM_DECIDED = [
  'follow',
  'calls-check',
  'call-session',
  'avatar-knock',
  'avatar-bell',
  'nudge',
  'meeting-invite',
];
const PARTICIPANT_PRESENCE_KINDS = ['avatar-say'];
const TAKING_PART = [
  'game-input',
  'game-event',
  'board-ink',
  'avatar-voice',
  'call-track',
  'avatar-hand',
];

describeRoomFanout(kit, {
  format: { format: DOCUMENT_FORMAT, leanAvatars: true, now: expect.any(Number) },
  keptAfterPurge: [],
  counted: 'Document',
  MAX_TAB_ID_LEN,
});
describeRoomRoles(kit, {
  kinds: { MUTATION_OP_KINDS, PRESENCE_OP_KINDS, ROOM_OP_KINDS, SYSTEM_OP_KINDS },
  withheld: [
    ...ADDRESSED,
    ...EDITOR_ONLY,
    ...ROOM_DECIDED,
    ...PARTICIPANT_PRESENCE_KINDS,
    ...TAKING_PART,
  ],
  audited: [ADDRESSED, EDITOR_ONLY],
  presenceBody: (kind) => (kind === 'viewport' ? { pan: { x: 1, y: 2 }, zoom: 1 } : { x: 1, y: 2 }),
  drawn: 'signpost',
});
describeRoomOrder(kit, { ledgerKeeps: 'notes', shape: 'signpost' });
describeRoomScope(kit, { workbenches: false, comments: false, knowsPictures: true });
describeRoomAgents(kit, {
  locks: {
    docs: 'docs/specs/007-editor/editor-app.md + docs/specs/012-collaboration/facilitator.md',
    by: 'facilitator',
  },
  viewersHold: true,
  components: false,
  shape: 'signpost',
});
describeRoomFacilitator(kit, { ROOM_MAX_CONNECTIONS, ROOM_FULL_CLOSE });

describe('DocumentRoom repeat hello', () => {
  // docs/specs/015-api/api.md "Realtime model": a hello that changes nothing on the roster sends nobody a new one,
  // so one socket at the frame-rate cap cannot make the room rebuild every roster; a real change still does.
  it('sends nobody a new roster for a repeat hello that changes nothing, and everyone one for a change', () => {
    const { room } = newRoom();
    const viewer = makeSocket();
    const peer = makeSocket();
    room.acceptSession(asWs(viewer), 'view');
    room.acceptSession(asWs(peer), 'edit');
    const hello = (ws: FakeSocket, name: string, color = '#000') =>
      sendFrame(room, ws, { kind: 'hello', participant: { id: 'x', name, color } });
    hello(viewer, 'Vic');
    hello(peer, 'Pat');
    const rosters = () => [
      receivedOf(viewer, 'presence').length,
      receivedOf(peer, 'presence').length,
    ];
    const before = rosters();
    // A hello's name is never read (docs/specs/014-identity/auth-and-guest-access.md "Presence names"), so a new
    // one changes nothing on the roster either.
    for (let i = 0; i < 20; i++) hello(viewer, i % 2 ? 'Vic' : 'Victor');
    expect(rosters()).toEqual(before);
    hello(viewer, 'Vic', '#111');
    expect(rosters()).toEqual([before[0]! + 1, before[1]! + 1]);
    expect(
      receivedOf(peer, 'presence')
        .at(-1)!
        .participants.map((p) => p.color),
    ).toEqual(['#111']);
  });
});

describe('DocumentRoom hello frame role forcing', () => {
  it('never stores an oversized hello name, so the attachment stays under the size limit', () => {
    const { room } = newRoom();
    const ws = makeSocket();
    room.acceptSession(asWs(ws), 'edit');

    // serializeAttachment enforces a small per-socket limit. The hello's name is never read now, and the room's own
    // pick is at most MAX_PARTICIPANT_NAME_LEN, so a hostile hello cannot make the persist throw.
    sendFrame(room, ws, {
      kind: 'hello',
      participant: { id: 'p', name: 'x'.repeat(5000), color: '#fff' },
    });

    const stored = storedPresence(ws);
    expect(stored?.name).not.toContain('xxx');
    expect(stored!.name.length).toBeLessThanOrEqual(120);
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

  // Speaking is taking part (docs/specs/008-canvas/avatar-mode.md "Who may speak"): a Participant's, never a
  // Viewer's (docs/specs/013-workspace/share-roles.md).
  const PARTICIPANT_PRESENCE_KINDS = ['avatar-say'];

  it("drops a Viewer's Whiteboard ink and relays a Participant's", () => {
    const { room } = newRoom();
    const editor = connect(room, 'editor', 'edit');
    const viewer = connect(room, 'viewer', 'view');
    const participant = connect(room, 'participant', 'participate');
    editor.ws.sent.length = 0;
    const op = {
      kind: 'board-ink',
      tabId: 't',
      boardId: 'wb',
      x: 5,
      y: 6,
      down: true,
      tool: 'pen',
      ink: 'blue',
      size: 1,
      pts: [5, 6],
    };
    sendFrame(room, viewer.ws, { kind: 'op', op });
    expect(opsReceived(editor.ws)).toHaveLength(0);
    sendFrame(room, participant.ws, { kind: 'op', op });
    expect(opsReceived(editor.ws)).toHaveLength(1);
  });
  it("drops a Viewer's game paddle and moments and relays a Participant's to the tab", () => {
    const { room } = newRoom();
    const editor = connect(room, 'editor', 'edit');
    const viewer = connect(room, 'viewer', 'view');
    const participant = connect(room, 'participant', 'participate');
    editor.ws.sent.length = 0;
    const input = { kind: 'game-input', tabId: 't', pieceId: 'table-1', seat: 1, axis: 0.4 };
    const miss = {
      kind: 'game-event',
      tabId: 't',
      pieceId: 'table-1',
      seat: 1,
      game: 'ping-pong',
      match: 'm1',
      seq: 2,
      event: 'miss',
      score: [1, 0],
    };
    for (const op of [input, miss]) sendFrame(room, viewer.ws, { kind: 'op', op });
    expect(opsReceived(editor.ws)).toHaveLength(0);
    for (const op of [input, miss]) sendFrame(room, participant.ws, { kind: 'op', op });
    expect(opsReceived(editor.ws)).toHaveLength(2);
  });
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

  it("drops a Viewer's raised hand and relays a Participant's to everyone", () => {
    const { room } = newRoom();
    const editor = connect(room, 'editor', 'edit');
    const other = connect(room, 'other', 'edit');
    const viewer = connect(room, 'viewer', 'view');
    const participant = connect(room, 'participant', 'participate');
    for (const c of [editor, other]) c.ws.sent.length = 0;
    const op = { kind: 'avatar-hand', tabId: 't', raised: true };
    sendFrame(room, viewer.ws, { kind: 'op', op });
    expect(opsReceived(editor.ws)).toHaveLength(0);
    sendFrame(room, participant.ws, { kind: 'op', op });
    expect(opsReceived(editor.ws)).toHaveLength(1);
    expect(opsReceived(other.ws)).toHaveLength(1);
  });
  it("drops a Viewer's call-track and relays a Participant's", () => {
    const { room } = newRoom();
    const editor = connect(room, 'editor', 'edit');
    const viewer = connect(room, 'viewer', 'view');
    const participant = connect(room, 'participant', 'participate');
    editor.ws.sent.length = 0;
    const op = {
      kind: 'call-track',
      tabId: 't',
      track: { sessionId: 's1', trackName: 'mic', token: 'tok' },
    };
    sendFrame(room, viewer.ws, { kind: 'op', op });
    expect(opsReceived(editor.ws)).toHaveLength(0);
    sendFrame(room, participant.ws, { kind: 'op', op });
    expect(opsReceived(editor.ws)).toHaveLength(1);
  });
  it('drops a malformed avatar-say even from an editor', () => {
    const { room } = newRoom();
    const speaker = connect(room, 'speaker', 'edit');
    const peer = connect(room, 'peer', 'edit');
    peer.ws.sent.length = 0;
    for (const bad of [{ text: 'x'.repeat(301) }, { text: '   ' }, { text: 7 }, { x: 'left' }]) {
      sendFrame(room, speaker.ws, {
        kind: 'op',
        op: { kind: 'avatar-say', tabId: 't', id: 'b1', text: 'hi', x: 1, y: 2, ...bad },
      });
    }
    expect(opsReceived(peer.ws)).toHaveLength(0);
  });

  // A knock (docs/specs/012-collaboration/knock.md): a Viewer walks too, so it may knock; once per 10 seconds, and its
  // answer reaches the knocker alone.
  it("relays a Viewer's knock once per 10 seconds, and sends its answer to the knocker alone", () => {
    const { room } = newRoom();
    const editor = connect(room, 'editor', 'edit');
    const viewer = connect(room, 'viewer', 'view');
    const bystander = connect(room, 'bystander', 'edit');
    for (const c of [editor, viewer, bystander]) c.ws.sent.length = 0;
    const knock = { kind: 'avatar-knock', tabId: 't', roomId: 'room-1' };
    sendFrame(room, viewer.ws, { kind: 'op', op: knock });
    sendFrame(room, viewer.ws, { kind: 'op', op: knock });
    expect(opsReceived(editor.ws)).toHaveLength(1);
    expect(opsReceived(bystander.ws)).toHaveLength(1);
    editor.ws.sent.length = 0;
    bystander.ws.sent.length = 0;
    const knockerId = storedPresence(viewer.ws)?.id;
    expect(knockerId).toBeTruthy();
    sendFrame(room, editor.ws, {
      kind: 'op',
      op: {
        kind: 'avatar-knock-answer',
        tabId: 't',
        targetId: knockerId,
        roomId: 'room-1',
        answer: 'in',
      },
    });
    expect(opsReceived(viewer.ws)).toHaveLength(1);
    expect(opsReceived(bystander.ws)).toHaveLength(0);
  });

  // A side meeting (docs/specs/012-collaboration/meetings.md "Side meetings"): the invite reaches its invitee alone, once
  // per 5 seconds per pair, never from a Viewer; the answer reaches the inviter alone.
  it("addresses a meeting invite and its answer, throttled per pair, and drops a Viewer's invite", () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date(1_000_000));
      const { room } = newRoom();
      const editor = connect(room, 'editor', 'edit');
      const viewer = connect(room, 'viewer', 'view');
      const bystander = connect(room, 'bystander', 'edit');
      for (const c of [editor, viewer, bystander]) c.ws.sent.length = 0;
      const viewerId = storedPresence(viewer.ws)?.id;
      const editorId = storedPresence(editor.ws)?.id;
      expect(viewerId && editorId).toBeTruthy();
      const invite = {
        kind: 'meeting-invite',
        tabId: 't',
        targetId: viewerId,
        meetingId: 'side-a',
      };
      sendFrame(room, editor.ws, { kind: 'op', op: invite });
      sendFrame(room, editor.ws, { kind: 'op', op: invite });
      expect(opsReceived(viewer.ws)).toHaveLength(1);
      expect(opsReceived(bystander.ws)).toHaveLength(0);
      vi.setSystemTime(new Date(1_000_000 + 5_001));
      sendFrame(room, editor.ws, { kind: 'op', op: invite });
      expect(opsReceived(viewer.ws)).toHaveLength(2);
      // A Viewer may not invite; it may answer.
      editor.ws.sent.length = 0;
      sendFrame(room, viewer.ws, { kind: 'op', op: { ...invite, targetId: editorId } });
      expect(opsReceived(editor.ws)).toHaveLength(0);
      sendFrame(room, viewer.ws, {
        kind: 'op',
        op: { ...invite, kind: 'meeting-invite-answer', targetId: editorId, answer: 'join' },
      });
      expect(opsReceived(editor.ws)).toHaveLength(1);
      expect(opsReceived(bystander.ws)).toHaveLength(0);
    } finally {
      vi.useRealTimers();
    }
  });

  // A reception bell (docs/specs/009-elements/workday-pieces.md "The wire"): a Viewer walks too, so it may ring; once
  // per 5 seconds per sender, to everyone, who each decide whether they stand in earshot.
  it("relays a Viewer's reception bell to everyone once per 5 seconds, and nothing malformed", () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date(1_000_000));
      const { room } = newRoom();
      const editor = connect(room, 'editor', 'edit');
      const viewer = connect(room, 'viewer', 'view');
      const bystander = connect(room, 'bystander', 'edit');
      for (const c of [editor, viewer, bystander]) c.ws.sent.length = 0;
      const bell = { kind: 'avatar-bell', tabId: 't', deskId: 'desk-1' };
      sendFrame(room, viewer.ws, { kind: 'op', op: bell });
      sendFrame(room, viewer.ws, { kind: 'op', op: bell });
      sendFrame(room, viewer.ws, { kind: 'op', op: { kind: 'avatar-bell', tabId: 't' } });
      expect(opsReceived(editor.ws)).toHaveLength(1);
      expect(opsReceived(bystander.ws)).toHaveLength(1);
      vi.setSystemTime(new Date(1_005_001));
      sendFrame(room, viewer.ws, { kind: 'op', op: bell });
      expect(opsReceived(editor.ws)).toHaveLength(2);
    } finally {
      vi.useRealTimers();
    }
  });

  // A game's moments (docs/specs/009-elements/social-pieces.md "A cap per sender", Work Tracker 624): at most
  // GAME_EVENT_CAP per sender per second, so a flood from one screen stops at the cap and a real rally never meets it.
  describe('game-event cap', () => {
    const moment = (seq: number) => ({
      kind: 'op',
      op: {
        kind: 'game-event',
        tabId: 't',
        pieceId: 'table-1',
        seat: 0,
        game: 'ping-pong',
        match: 'm1',
        seq,
        event: 'miss',
        score: [0, 1],
      },
    });
    const withClock = (run: () => void) => {
      vi.useFakeTimers();
      try {
        vi.setSystemTime(new Date(1_000_000));
        run();
      } finally {
        vi.useRealTimers();
      }
    };

    it('relays at most the cap from one flooding sender, and the others still play', () => {
      withClock(() => {
        const { room } = newRoom();
        const flooder = connect(room, 'flooder', 'participate');
        const other = connect(room, 'other', 'edit');
        const watcher = connect(room, 'watcher', 'view');
        for (const c of [flooder, other, watcher]) c.ws.sent.length = 0;
        for (let seq = 1; seq <= 100; seq += 1) sendFrame(room, flooder.ws, moment(seq));
        expect(opsReceived(watcher.ws)).toHaveLength(GAME_EVENT_CAP);
        sendFrame(room, other.ws, moment(1));
        expect(opsReceived(watcher.ws)).toHaveLength(GAME_EVENT_CAP + 1);
        vi.setSystemTime(new Date(1_000_000 + GAME_EVENT_WINDOW_MS));
        sendFrame(room, flooder.ws, moment(101));
        expect(opsReceived(watcher.ws)).toHaveLength(GAME_EVENT_CAP + 2);
      });
    });

    it('lets a fast rally through untouched', () => {
      withClock(() => {
        const { room } = newRoom();
        const left = connect(room, 'left', 'participate');
        const right = connect(room, 'right', 'participate');
        const watcher = connect(room, 'watcher', 'view');
        for (const c of [left, right, watcher]) c.ws.sent.length = 0;
        // A minute of the fastest rally (a strike from each end every 300 ms), then a miss and its serve together.
        let seq = 0;
        for (let at = 0; at < 60_000; at += 300) {
          vi.setSystemTime(new Date(1_000_000 + at));
          sendFrame(room, at % 600 === 0 ? left.ws : right.ws, moment((seq += 1)));
        }
        sendFrame(room, right.ws, moment((seq += 1)));
        sendFrame(room, right.ws, moment((seq += 1)));
        expect(opsReceived(watcher.ws)).toHaveLength(seq);
      });
    });
  });

  // A nudge (docs/specs/012-collaboration/nudge.md "The wire", "Share roles"): to its target alone, once per 2 minutes
  // per pair; a second is refused back to the sender alone with the time left; a Viewer's is dropped.
  describe('nudge', () => {
    it("delivers a Participant's nudge to its target alone, and refuses a second inside 2 minutes", () => {
      vi.useFakeTimers();
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      try {
        vi.setSystemTime(new Date(1_000_000));
        const { room } = newRoom();
        const sender = connect(room, 'sender', 'participate');
        const target = connect(room, 'target', 'view');
        const bystander = connect(room, 'bystander', 'edit');
        for (const c of [sender, target, bystander]) c.ws.sent.length = 0;
        const targetId = storedPresence(target.ws)!.id;
        const senderId = storedPresence(sender.ws)!.id;
        sendFrame(room, sender.ws, { kind: 'op', op: { kind: 'nudge', targetId, extra: 'x' } });
        expect(opsReceived(target.ws)).toEqual([
          { kind: 'op', from: senderId, op: { kind: 'nudge', targetId } },
        ]);
        expect(opsReceived(bystander.ws)).toHaveLength(0);
        expect(opsReceived(sender.ws)).toHaveLength(0);

        vi.setSystemTime(new Date(1_000_000 + 18_000));
        sendFrame(room, sender.ws, { kind: 'op', op: { kind: 'nudge', targetId } });
        expect(opsReceived(target.ws)).toHaveLength(1);
        expect(opsReceived(sender.ws)).toEqual([
          {
            kind: 'op',
            from: targetId,
            op: { kind: 'nudge-refused', targetId, retryInMs: 102_000 },
          },
        ]);
        expect(warn).toHaveBeenCalledWith('[nudge] refused', { retryInMs: 102_000 });

        vi.setSystemTime(new Date(1_000_000 + 120_000));
        sendFrame(room, sender.ws, { kind: 'op', op: { kind: 'nudge', targetId } });
        expect(opsReceived(target.ws)).toHaveLength(2);
      } finally {
        warn.mockRestore();
        vi.useRealTimers();
      }
    });

    it("drops a Viewer's nudge, one to yourself, one to nobody and a malformed one; an Editor's passes", () => {
      const { room } = newRoom();
      const viewer = connect(room, 'viewer', 'view');
      const editor = connect(room, 'editor', 'edit');
      const target = connect(room, 'target', 'participate');
      for (const c of [viewer, editor, target]) c.ws.sent.length = 0;
      const targetId = storedPresence(target.ws)!.id;
      const editorId = storedPresence(editor.ws)!.id;
      sendFrame(room, viewer.ws, { kind: 'op', op: { kind: 'nudge', targetId } });
      expect(opsReceived(target.ws)).toHaveLength(0);
      sendFrame(room, editor.ws, { kind: 'op', op: { kind: 'nudge', targetId: editorId } });
      sendFrame(room, editor.ws, { kind: 'op', op: { kind: 'nudge', targetId: 'nobody' } });
      sendFrame(room, editor.ws, { kind: 'op', op: { kind: 'nudge', targetId: '' } });
      expect(opsReceived(editor.ws)).toHaveLength(0);
      expect(opsReceived(viewer.ws)).toHaveLength(0);
      sendFrame(room, editor.ws, { kind: 'op', op: { kind: 'nudge', targetId } });
      expect(opsReceived(target.ws)).toHaveLength(1);
    });

    it('holds the window across a second socket of the same person, and drops a nudge to your own other tab', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      try {
        const { room } = newRoom();
        const hello = (id: string, key: string, role: 'edit' | 'participate') => {
          const ws = makeSocket();
          // The key is the session's, pinned at the upgrade (docs/specs/013-workspace/share-roles.md "The collab key").
          room.acceptSession(asWs(ws), role, false, null, null, null, null, null, null, key);
          sendFrame(room, ws, { kind: 'hello', participant: { id, name: id, color: '#000' } });
          ws.sent.length = 0;
          return ws;
        };
        const tabOne = hello('a1', 'a'.repeat(32), 'edit');
        const tabTwo = hello('a2', 'a'.repeat(32), 'edit');
        const target = hello('b', 'b'.repeat(32), 'participate');
        const targetId = storedPresence(target)!.id;
        sendFrame(room, tabOne, { kind: 'op', op: { kind: 'nudge', targetId } });
        sendFrame(room, tabTwo, { kind: 'op', op: { kind: 'nudge', targetId } });
        expect(opsReceived(target)).toHaveLength(1);
        expect(opsReceived(tabTwo)).toHaveLength(1);
        sendFrame(room, tabOne, {
          kind: 'op',
          op: { kind: 'nudge', targetId: storedPresence(tabTwo)!.id },
        });
        expect(opsReceived(tabTwo)).toHaveLength(1);
      } finally {
        warn.mockRestore();
      }
    });

    it("drops a client's forged nudge-refused", () => {
      const { room } = newRoom();
      const editor = connect(room, 'editor', 'edit');
      const other = connect(room, 'other', 'edit');
      other.ws.sent.length = 0;
      const op = { kind: 'nudge-refused', targetId: storedPresence(other.ws)!.id, retryInMs: 5 };
      sendFrame(room, editor.ws, { kind: 'op', op });
      expect(opsReceived(other.ws)).toHaveLength(0);
    });
  });

  // Avatar-mode shove (docs/specs/008-canvas/avatar-mode.md). It is ADDRESSED, not broadcast: the room
  // delivers it to the named presence and nobody else. That routing has to live
  // here because presence ids are server-minted (docs/specs/015-api/public-api-and-tokens.md §6) — a client never
  // learns its own, so it cannot recognise a push aimed at it, and an earlier
  // build that made the receiver check `targetId` against its local id dropped
  // every real push on the floor.
  it('delivers an avatar-push only to the addressed session', () => {
    const { room } = newRoom();
    const pusher = connect(room, 'pusher', 'edit');
    const target = connect(room, 'target', 'edit');
    const bystander = connect(room, 'bystander', 'edit');
    for (const c of [pusher, target, bystander]) c.ws.sent.length = 0;

    const targetId = storedPresence(target.ws)?.id;
    sendFrame(room, pusher.ws, {
      kind: 'op',
      op: { kind: 'avatar-push', tabId: 't', targetId, dx: 1, dy: 0 },
    });

    expect(opsReceived(target.ws)).toHaveLength(1);
    expect(opsReceived(bystander.ws)).toHaveLength(0);
    expect(opsReceived(pusher.ws)).toHaveLength(0);
  });

  // The room checks the sender may let anyone speak (#495): an Editor here; a Participant off a stage is refused in
  // document-room-calls.test.ts.
  it('delivers a let-speak only to the hand’s owner, and never a Viewer’s', () => {
    const { room } = newRoom();
    const speaker = connect(room, 'speaker', 'edit');
    const target = connect(room, 'target', 'participate');
    const bystander = connect(room, 'bystander', 'edit');
    const viewer = connect(room, 'viewer', 'view');
    for (const c of [speaker, target, bystander]) c.ws.sent.length = 0;

    const targetId = storedPresence(target.ws)?.id;
    const op = { kind: 'avatar-let-speak', tabId: 't', targetId, on: true };
    sendFrame(room, viewer.ws, { kind: 'op', op });
    expect(opsReceived(target.ws)).toHaveLength(0);
    sendFrame(room, speaker.ws, { kind: 'op', op });

    expect(opsReceived(target.ws)).toHaveLength(1);
    expect(opsReceived(bystander.ws)).toHaveLength(0);
    expect(opsReceived(speaker.ws)).toHaveLength(0);
  });

  // A knock, a ring, a let-speak and a hand reach peers as the wire defines them: the copy the gate parsed, never the
  // frame as sent, so a field a client adds (a forged name, a payload) reaches nobody.
  it('relays a knock, its answer, a ring and a let-speak as parsed, without fields the wire lacks', () => {
    const { room } = newRoom();
    const editor = connect(room, 'editor', 'edit');
    const guest = connect(room, 'guest', 'participate');
    for (const c of [editor, guest]) c.ws.sent.length = 0;
    const guestId = storedPresence(guest.ws)?.id;
    const extra = { name: 'The Owner', html: '<b>x</b>' };
    sendFrame(room, guest.ws, {
      kind: 'op',
      op: { kind: 'avatar-knock', tabId: 't', roomId: 'room-1', ...extra },
    });
    sendFrame(room, guest.ws, {
      kind: 'op',
      op: { kind: 'avatar-bell', tabId: 't', deskId: 'desk-1', ...extra },
    });
    sendFrame(room, guest.ws, {
      kind: 'op',
      op: { kind: 'avatar-hand', tabId: 't', raised: true, ...extra },
    });
    sendFrame(room, editor.ws, {
      kind: 'op',
      op: {
        kind: 'avatar-knock-answer',
        tabId: 't',
        targetId: guestId,
        roomId: 'room-1',
        answer: 'in',
        ...extra,
      },
    });
    sendFrame(room, editor.ws, {
      kind: 'op',
      op: { kind: 'avatar-let-speak', tabId: 't', targetId: guestId, on: true, ...extra },
    });
    const opsOf = (ws: FakeSocket) => opsReceived(ws).map((f) => (f as { op: unknown }).op);
    expect(opsOf(editor.ws)).toEqual([
      { kind: 'avatar-knock', tabId: 't', roomId: 'room-1' },
      { kind: 'avatar-bell', tabId: 't', deskId: 'desk-1' },
      { kind: 'avatar-hand', tabId: 't', raised: true },
    ]);
    expect(opsOf(guest.ws)).toEqual([
      {
        kind: 'avatar-knock-answer',
        tabId: 't',
        targetId: guestId,
        roomId: 'room-1',
        answer: 'in',
      },
      { kind: 'avatar-let-speak', tabId: 't', targetId: guestId, on: true },
    ]);
  });

  it('drops an avatar-push aimed at nobody rather than broadcasting it', () => {
    const { room } = newRoom();
    const pusher = connect(room, 'pusher', 'edit');
    const peer = connect(room, 'peer', 'edit');
    peer.ws.sent.length = 0;

    sendFrame(room, pusher.ws, {
      kind: 'op',
      op: { kind: 'avatar-push', tabId: 't', targetId: 'nobody-here', dx: 1, dy: 0 },
    });

    expect(opsReceived(peer.ws)).toHaveLength(0);
  });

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

  it('relays an avatar-push from a view-role session', () => {
    const { room } = newRoom();
    const viewer = connect(room, 'viewer', 'view');
    const target = connect(room, 'target', 'edit');
    target.ws.sent.length = 0;

    sendFrame(room, viewer.ws, {
      kind: 'op',
      op: {
        kind: 'avatar-push',
        tabId: 't',
        targetId: storedPresence(target.ws)?.id,
        dx: 0,
        dy: 1,
      },
    });

    expect(opsReceived(target.ws)).toHaveLength(1);
  });
});

// ── The facilitator baton (docs/specs/012-collaboration/facilitator.md) ──────────────────────────────────
//
// The room is the only thing that can arbitrate this, so these cover what
// only it can get wrong: who is told, who is told the TOKEN, and the one op
// it can enforce.

describe('DocumentRoom collaboration ledger (docs/specs/012-collaboration/collab-race-hardening.md phase 3)', () => {
  function editor(room: DocumentRoom) {
    const ws = makeSocket();
    room.acceptSession(asWs(ws), 'edit');
    sendFrame(room, ws, { kind: 'hello', participant: { id: 'e', name: 'E', color: '#000' } });
    return ws;
  }
  // One notice board note unpinned, a multi-writer change a room records (the `notice-unpin` delta).
  const answer = (noteId: string) => ({
    kind: 'op',
    op: {
      kind: 'el-delta',
      tabId: 't1',
      elementId: 'card',
      delta: { kind: 'notice-unpin', noteId, by: 'e' },
    },
  });
  const ledger = async (room: DocumentRoom, epoch = room.epoch) =>
    (await room.fetch(new Request(`https://room/ledger?tab=t1&epoch=${epoch}`))).json();

  it('records each answer with the seq it took, and serves the tab ledger', async () => {
    const { room } = newRoom();
    const ws = editor(room);
    sendFrame(room, ws, answer('a'));
    sendFrame(room, ws, answer('b'));
    const body = (await ledger(room)) as {
      elements: Record<string, { notes: { unpins: Record<string, { seq: number }> } }>;
    };
    expect(body.elements.card!.notes.unpins).toEqual({
      a: { by: 'e', seq: 1 },
      b: { by: 'e', seq: 2 },
    });
  });

  // docs/specs/009-elements/social-pieces.md "The author is the sender's", "Trust" (Work Tracker 624): a note and a
  // score posted under someone else's name are stored, and relayed, under the sender's own.
  it("stores and relays a pinned note's author and a posted score's name as the sender's, not the frame's", async () => {
    const { room } = newRoom();
    const ws = makeSocket();
    // Ann's name is her profile's, as the api stamped it on the upgrade; her hello claims another.
    room.acceptSession(
      asWs(ws),
      'participate',
      false,
      null,
      null,
      'tag-ann',
      'adder-ann',
      null,
      null,
      null,
      null,
      'Ann',
    );
    sendFrame(room, ws, {
      kind: 'hello',
      participant: { id: 'p', name: 'Their Boss', color: '#000' },
    });
    const peer = editor(room);
    peer.sent.length = 0;
    const note = { id: 'n1', text: 'Lunch?', author: 'Their Boss', by: 'adder-ann', at: 1 };
    const score = { id: 's1', name: 'Their Boss', score: 50, ms: 2000, by: 'adder-ann', at: 1 };
    const delta = (elementId: string, d: unknown) => ({
      kind: 'op',
      op: { kind: 'el-delta', tabId: 't1', elementId, delta: d },
    });
    sendFrame(room, ws, delta('board', { kind: 'notice-pin', note }));
    sendFrame(room, ws, delta('machine', { kind: 'arcade-score', score }));
    const body = (await ledger(room)) as {
      elements: Record<
        string,
        {
          notes?: { pins: Record<string, { note: { author: string } }> };
          arcade?: { scores: Record<string, { score: { name: string } }> };
        }
      >;
    };
    expect(body.elements.board!.notes!.pins.n1!.note.author).toBe('Ann');
    expect(body.elements.machine!.arcade!.scores.s1!.score.name).toBe('Ann');
    const relayed = receivedOf(peer, 'op').map(
      (m) => (m.op as { delta: { note?: { author: string }; score?: { name: string } } }).delta,
    );
    expect(relayed.map((d) => d.note?.author ?? d.score?.name)).toEqual(['Ann', 'Ann']);
  });

  // docs/specs/009-elements/gathering-pieces.md "Whose clock".
  it("keeps and passes on a gathering piece's act stamped far ahead at the room's own time", async () => {
    const { room } = newRoom();
    const ws = editor(room);
    const peer = editor(room);
    peer.sent.length = 0;
    const before = Date.now();
    const ahead = before + 24 * 60 * 60 * 1000;
    const send = (elementId: string, act: Record<string, unknown>) =>
      sendFrame(room, ws, {
        kind: 'op',
        op: { kind: 'el-delta', tabId: 't1', elementId, delta: { kind: 'piece-play', act } },
      });
    send('b', { do: 'celebrate', id: 'x', at: ahead });
    send('g', { do: 'garden-water', id: 'w', at: ahead });
    send('m', {
      do: 'karaoke-sing',
      song: { title: 'T', lines: ['a'] },
      startedAt: ahead,
      by: 'k',
    });
    send('p', { do: 'celebrate', id: 'y', at: 5 });
    const stampOf = (act: { at?: number; startedAt?: number }) => act.at ?? act.startedAt!;
    const relayed = receivedOf(peer, 'op').map((m) =>
      stampOf((m.op as { delta: { act: { at?: number } } }).delta.act),
    );
    const body = (await ledger(room)) as {
      elements: Record<string, { play: { acts: Record<string, { act: { at?: number } }> } }>;
    };
    const kept = ['b', 'g', 'm'].map((id) =>
      stampOf(Object.values(body.elements[id]!.play.acts)[0]!.act),
    );
    for (const at of [...relayed.slice(0, 3), ...kept]) {
      expect(at).toBeGreaterThanOrEqual(before);
      expect(at).toBeLessThanOrEqual(Date.now());
    }
    // A past stamp is left as it came.
    expect(relayed[3]).toBe(5);
  });
});

describe('DocumentRoom comment author ids (docs/specs/012-collaboration/collab-race-hardening.md)', () => {
  it('strips them from every op it relays, whatever a client sent', () => {
    const { room } = newRoom();
    const editor = makeSocket();
    const peer = makeSocket();
    room.acceptSession(asWs(editor), 'edit');
    room.acceptSession(asWs(peer), 'edit');
    sendFrame(room, editor, { kind: 'hello', participant: { id: 'e', name: 'Ed', color: '#000' } });
    sendFrame(room, peer, { kind: 'hello', participant: { id: 'p', name: 'P', color: '#111' } });
    const comment = {
      id: 'c',
      text: 'hi',
      createdAt: 1,
      authorName: 'Boss',
      authorColor: '#fff',
      authorId: 'owner-secret',
    };
    sendFrame(room, editor, {
      kind: 'op',
      op: {
        kind: 'el',
        tabId: 't',
        op: {
          kind: 'update',
          element: {
            id: 'a',
            type: 'shape',
            shape: 'signpost',
            x: 0,
            y: 0,
            width: 1,
            height: 1,
            commentThread: { comments: [comment], resolved: false },
          },
        },
      },
    });
    const received = peer.sent.join('\n');
    expect(received).not.toContain('owner-secret');
    // A comment delta is dropped at the op gate (not-in-livehuddle.md "Comments, actions, links and notes").
  });
});

// docs/specs/013-workspace/tab-scoped-share-links.md, Realtime. A session admitted on a link scoped to tab
// t2 receives nothing about t1, can't change t1, and is shut out when its
// link is revoked or rescoped.
describe('DocumentRoom tab-scoped sessions', () => {
  // docs/specs/015-api/api.md "Access changes end the sessions they affect": the api's internal
  // /close-sessions ends only the matched sessions, with 4005, and broadcasts nothing.
  describe('POST /close-sessions', () => {
    const TAG = 'a'.repeat(64);
    const closeSessions = (room: DocumentRoom, body: unknown) =>
      room.fetch(
        new Request('https://room/close-sessions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        }),
      );

    // livehuddle has no workbenches (docs/specs/002-project-scope/not-in-livehuddle.md): no session carries a
    // pairing, so the shared `workbench` match closes nobody.
    it('closes nobody for a workbench pairing', async () => {
      const PAIRING = '3f1c9a2e-7b4d-4c8e-9a1f-2b3c4d5e6f70';
      const { room, state } = newRoom();
      const person = makeSocket() as FakeSocket & { closed?: [number, string] };
      scopedSession(state, person, presence('p-p', 'edit'), null);
      Object.assign(person.attachment as object, { personTag: TAG });
      expect((await closeSessions(room, { match: 'workbench', pairingId: PAIRING })).status).toBe(
        204,
      );
      expect(person.closed).toBeUndefined();
    });
  });
});
