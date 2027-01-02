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
  presence,
  sendFrame,
  storedPresence,
} from '@liveworkspace/api-core/testing/room-kit';
import { DatabaseSync } from 'node:sqlite';
import { nodeItemSql } from '@liveworkspace/index-app/testing';
import { MAX_TAB_ID_LEN } from './document-room-rules';
import { describe, expect, it, vi } from 'vitest';
import {
  DOCUMENT_FORMAT,
  MUTATION_OP_KINDS,
  PRESENCE_OP_KINDS,
  ROOM_OP_KINDS,
  SYSTEM_OP_KINDS,
} from '@liveknowledge/api-schema';
import type { RoomIncoming } from '@liveknowledge/api-schema';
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
const { newRoom, seedSession } = kit;

describeLiveEmbedPictures(kit);
const EDITOR_ONLY = ['drag-preview', 'page-editing', 'page-saved'];

describeRoomFanout(kit, {
  format: { format: DOCUMENT_FORMAT },
  keptAfterPurge: [],
  counted: 'Document',
  MAX_TAB_ID_LEN,
});
describeRoomRoles(kit, {
  kinds: { MUTATION_OP_KINDS, PRESENCE_OP_KINDS, ROOM_OP_KINDS, SYSTEM_OP_KINDS },
  withheld: [...EDITOR_ONLY, 'follow', 'article-hold'],
  audited: [EDITOR_ONLY],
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

// docs/specs/030-knowledgebase/editing.md "Edit mode", "Save", "Share roles"; blueprint blueprints/editing.md "Room
// frames" and "Security and trust".
describe('DocumentRoom page editing', () => {
  type Roster = { participants: { id: string; editing?: string }[] };
  const rosters = (ws: FakeSocket) => receivedOf(ws, 'presence') as unknown as Roster[];
  const opsReceived = (ws: FakeSocket): unknown[] => receivedOf(ws, 'op');
  function connect(room: DocumentRoom, id: string, role: 'edit' | 'view') {
    const ws = makeSocket();
    room.acceptSession(asWs(ws), role);
    sendFrame(room, ws, { kind: 'hello', participant: { id, name: id, color: '#000' } });
    return { ws };
  }
  const editingOf = (ws: FakeSocket, id: string) =>
    rosters(ws)
      .at(-1)
      ?.participants.find((p) => p.id === id)?.editing;

  it('keeps who is editing on the roster, never relays it, and takes it only from an Editor', () => {
    const { room, state } = newRoom();
    const a = makeSocket();
    const v = makeSocket();
    seedSession(state, a, presence('p-a', 'edit'));
    seedSession(state, v, presence('p-v', 'view'));

    sendFrame(room, a, { kind: 'op', op: { kind: 'page-editing', tabId: 't1' } });
    expect(editingOf(v, 'p-a')).toBe('t1');
    expect(opsReceived(v)).toHaveLength(0);
    const sent = v.sent.length;
    // The same again changes nothing and sends nothing.
    sendFrame(room, a, { kind: 'op', op: { kind: 'page-editing', tabId: 't1' } });
    expect(v.sent.length).toBe(sent);

    sendFrame(room, v, { kind: 'op', op: { kind: 'page-editing', tabId: 't1' } });
    expect(editingOf(a, 'p-v')).toBeUndefined();

    sendFrame(room, a, { kind: 'op', op: { kind: 'page-editing', tabId: null } });
    expect(editingOf(v, 'p-a')).toBeUndefined();
  });

  it("relays an Editor's save, and drops anyone else's", () => {
    const { room } = newRoom();
    const editor = connect(room, 'editor', 'edit');
    const viewer = connect(room, 'viewer', 'view');
    const other = connect(room, 'other', 'edit');
    other.ws.sent.length = 0;
    sendFrame(room, viewer.ws, { kind: 'op', op: { kind: 'page-saved', tabId: 't' } });
    expect(opsReceived(other.ws)).toHaveLength(0);
    sendFrame(room, editor.ws, { kind: 'op', op: { kind: 'page-saved', tabId: 't' } });
    expect(opsReceived(other.ws)).toHaveLength(1);
  });

  it('never sends the draft to a session that cannot edit, live or on catch-up', () => {
    const { room } = newRoom();
    const editor = connect(room, 'editor', 'edit');
    const peer = connect(room, 'peer', 'edit');
    const viewer = connect(room, 'viewer', 'view');
    peer.ws.sent.length = 0;
    viewer.ws.sent.length = 0;
    const draftOp = { kind: 'article', tabId: 't', flow: 'draft', blocks: [] };
    const metaOp = { kind: 'tab-meta', tabId: 't', patch: { draft: { by: 'P', at: 1, base: {} } } };
    sendFrame(room, editor.ws, { kind: 'op', op: draftOp });
    sendFrame(room, editor.ws, { kind: 'op', op: metaOp });
    expect(opsReceived(peer.ws)).toHaveLength(2);
    expect(opsReceived(viewer.ws)).toHaveLength(0);

    const late = connect(room, 'late', 'view');
    sendFrame(room, late.ws, { kind: 'sync', epoch: room.epoch, lastSeq: 0 });
    const catchup = late.ws.sent
      .map((s) => JSON.parse(s) as { kind: string; ops?: unknown[] })
      .filter((m) => m.kind === 'catchup')
      .at(-1)!;
    expect(catchup.ops).toEqual([]);
    const lateEditor = connect(room, 'late-editor', 'edit');
    sendFrame(room, lateEditor.ws, { kind: 'sync', epoch: room.epoch, lastSeq: 0 });
    const editorCatchup = lateEditor.ws.sent
      .map((s) => JSON.parse(s) as { kind: string; ops?: unknown[] })
      .filter((m) => m.kind === 'catchup')
      .at(-1)!;
    expect(editorCatchup.ops).toHaveLength(2);
  });
});

// docs/specs/009-elements/images.md "A tab-scoped writer places only its own pictures": a scoped Editor's op naming a
// picture the knowledgebase already knows (placed on another tab, or granted) that its tab does not place is dropped, so an
// unscoped peer never saves it into the tab. An id the knowledgebase does not know yet (a fresh upload) still relays.
describe('a tab-scoped writer placing pictures', () => {
  // A Participant writes pages here as an Editor does (docs/specs/013-workspace/share-roles.md), so the same line holds.
  it.each(['edit', 'participate'] as const)(
    "drops an op (%s) naming a picture its tab doesn't place that the knowledgebase knows",
    (role) => {
      const { room, state } = newRoom();
      const db = new DatabaseSync(':memory:');
      db.exec(`CREATE TABLE image_refs (tab_id TEXT NOT NULL, image_id TEXT NOT NULL, PRIMARY KEY (tab_id, image_id));
             CREATE TABLE image_grants (image_id TEXT PRIMARY KEY, created_at INTEGER NOT NULL);
             INSERT INTO image_refs VALUES ('t1', 'img-mine'), ('t2', 'img-theirs');
             INSERT INTO image_grants VALUES ('img-granted', 1);`);
      (state.storage as unknown as { sql: unknown }).sql = nodeItemSql(db);
      (room as unknown as { schemaReady: boolean }).schemaReady = true;
      const scoped = makeSocket();
      const peer = makeSocket();
      const owner = makeSocket();
      seedSession(state, scoped, { ...presence('scoped', role), tabId: 't1' });
      (scoped.attachment as { tabScope?: string }).tabScope = 't1';
      seedSession(state, peer, { ...presence('peer', 'edit'), tabId: 't1' });
      seedSession(state, owner, { ...presence('owner', 'edit'), tabId: 't1' });
      const picture = (id: string, imageId: string) => ({
        id,
        type: 'image',
        x: 0,
        y: 0,
        width: 10,
        height: 10,
        imageId,
      });
      const place = (id: string, imageId: string) => ({
        kind: 'el',
        tabId: 't1',
        op: { kind: 'add', at: 0, element: picture(id, imageId) },
      });
      const relayed = () =>
        receivedOf(peer, 'op').map((m) => {
          const op = m.op as { kind: string; op?: { element?: { id: string }; id?: string } };
          return op.op?.element?.id ?? op.op?.id ?? op.kind;
        });
      for (const [id, imageId] of [
        ['e1', 'img-mine'],
        ['e2', 'img-theirs'],
        ['e3', 'img-granted'],
        ['e4', 'img-new'],
      ]) {
        sendFrame(room, scoped, { kind: 'op', op: place(id!, imageId!) });
      }
      sendFrame(room, scoped, {
        kind: 'op',
        op: {
          kind: 'el',
          tabId: 't1',
          op: { kind: 'patch', id: 'e1', set: { imageId: 'img-theirs' } },
        },
      });
      sendFrame(room, scoped, {
        kind: 'op',
        op: {
          kind: 'tab',
          tabId: 't1',
          tab: { id: 't1', elements: [picture('e6', 'img-theirs')] },
        },
      });
      expect(relayed()).toEqual(['e1', 'e4']);
      // An unscoped Editor places any picture.
      sendFrame(room, owner, { kind: 'op', op: place('e5', 'img-theirs') });
      expect(relayed()).toEqual(['e1', 'e4', 'e5']);
    },
  );
});
