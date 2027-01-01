import { describeLiveEmbedPictures } from '@liveworkspace/api-core/testing/embed-pictures-suite';
import { describeRoomAgents } from '@liveworkspace/api-core/testing/room-agents-suite';
import { describeRoomFanout } from '@liveworkspace/api-core/testing/room-fanout-suite';
import { describeRoomOrder } from '@liveworkspace/api-core/testing/room-order-suite';
import { describeRoomRoles } from '@liveworkspace/api-core/testing/room-roles-suite';
import { describeRoomScope } from '@liveworkspace/api-core/testing/room-scope-suite';
import {
  roomKit,
  type FakeSocket,
  asWs,
  makeSocket,
  sendFrame,
  storedPresence,
} from '@liveworkspace/api-core/testing/room-kit';
import { MAX_TAB_ID_LEN } from './document-room-rules';
import { describe, expect, it, vi } from 'vitest';
import {
  DOCUMENT_FORMAT,
  MUTATION_OP_KINDS,
  PRESENCE_OP_KINDS,
  ROOM_OP_KINDS,
  SYSTEM_OP_KINDS,
} from '@livedocuments/api-schema';
import type { RoomIncoming } from '@livedocuments/api-schema';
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
      s.tabScope ?? null,
      s.shareCode ?? null,
      s.personTag ?? null,
      s.pairing ?? null,
      null,
      null,
      false,
      s.collabKey ?? null,
      s.reactionPerson ?? null,
      s.apiToken ?? null,
    ),
  namesFromHello: true,
});
const { newRoom } = kit;

describeLiveEmbedPictures(kit);

describeRoomFanout(kit, {
  format: { format: DOCUMENT_FORMAT },
  keptAfterPurge: [],
  counted: 'Document',
  MAX_TAB_ID_LEN,
});
describeRoomRoles(kit, {
  kinds: { MUTATION_OP_KINDS, PRESENCE_OP_KINDS, ROOM_OP_KINDS, SYSTEM_OP_KINDS },
  withheld: ['drag-preview', 'follow', 'article-hold'],
  audited: [['drag-preview']],
  presenceBody: () => ({ x: 1, y: 2, pan: { x: 1, y: 2 }, zoom: 1 }),
  drawn: 'square',
});
describeRoomOrder(kit, { ledgerKeeps: 'comments', shape: 'square' });
describeRoomScope(kit, { workbenches: true, comments: true, knowsPictures: true });
describeRoomAgents(kit, {
  locks: { docs: 'docs/specs/007-editor/editor-app.md', by: 'editors' },
  viewersHold: false,
  components: false,
  shape: 'square',
});

// docs/specs/014-identity/profile-picture.md §2: a picture switched on or off over the open socket.
describe('DocumentRoom identity frame', () => {
  const PICTURE = 'https://lh3.googleusercontent.com/a/ann';
  const ann = (picture?: string) => ({
    id: 'x',
    name: 'Ann',
    color: '#000',
    ...(picture ? { picture } : {}),
  });

  it('updates an account session’s picture in place, keeping its tab, and only after hello', () => {
    const { room } = newRoom();
    const ws = makeSocket();
    room.acceptSession(asWs(ws), 'edit', null, null, 'tag', null, null, null, true);
    sendFrame(room, ws, { kind: 'identity', participant: ann(PICTURE) });
    expect(storedPresence(ws)).toBeNull();
    sendFrame(room, ws, { kind: 'hello', participant: { ...ann(), tabId: 't1' } });
    sendFrame(room, ws, { kind: 'identity', participant: ann(PICTURE) });
    expect(storedPresence(ws)?.picture).toBe(PICTURE);
    expect(storedPresence(ws)?.tabId).toBe('t1');
    sendFrame(room, ws, { kind: 'identity', participant: ann() });
    expect(storedPresence(ws)).not.toHaveProperty('picture');
  });

  it('keeps no picture from a session that is not an account', () => {
    const { room } = newRoom();
    const ws = makeSocket();
    const info = vi.spyOn(console, 'info').mockImplementation(() => {});
    room.acceptSession(asWs(ws), 'edit', null, null, 'tag');
    sendFrame(room, ws, { kind: 'hello', participant: ann(PICTURE) });
    sendFrame(room, ws, { kind: 'identity', participant: ann(PICTURE) });
    expect(storedPresence(ws)).not.toHaveProperty('picture');
    info.mockRestore();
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

  // docs/specs/007-editor/article-pages.md "Collaboration": a writer's caret is presence. Sent at
  // cursor rates while someone types, so a `seq` would flood the catch-up log with carets.
  it("relays a writer's article caret unordered, and its null too", () => {
    const { room } = newRoom();
    const writer = connect(room, 'writer', 'edit');
    const other = connect(room, 'other', 'edit');
    other.ws.sent.length = 0;

    sendFrame(room, writer.ws, {
      kind: 'op',
      op: { kind: 'article-caret', tabId: 't', flow: 'f', blockId: 'b', offset: 3 },
    });
    sendFrame(room, writer.ws, {
      kind: 'op',
      op: { kind: 'article-caret', tabId: 't', flow: null },
    });

    const received = opsReceived(other.ws);
    expect(received).toHaveLength(2);
    for (const msg of received) expect(msg).not.toHaveProperty('seq');
  });
});
