// Suites every product's room runs over its own Durable Object: hostile frames, and the ids a Viewer sees.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { collabKeyFor } from '../collab-key';

type Room = {
  webSocketMessage(ws: WebSocket, message: string): unknown;
  opLog: readonly unknown[];
};
type RoomClass<R extends Room = Room> = new (state: DurableObjectState, env: never) => R;

export function describeHostileFrames(f: { Room: RoomClass; item: string }): void {
  // Hostile frames the room must drop or survive (each product's docs/specs/015-api/api.md "every inbound frame"). A
  // frame nested past the depth cap parses, but the room could not write it back out: the sender's socket used to throw, and an Editor's
  // op sat in the catch-up log, so every later catch-up threw and nobody who reconnected or joined was caught up again.

  type Socket = { sent: string[]; attachment: unknown };

  function newRoom() {
    const sockets: Socket[] = [];
    const kv = new Map<string, unknown>();
    const state = {
      acceptWebSocket: () => {},
      getWebSockets: () => sockets.map(wsOf),
      storage: {
        get: (k: string) => Promise.resolve(kv.get(k)),
        put: (k: string, v: unknown) => Promise.resolve(void kv.set(k, v)),
        delete: (k: string) => Promise.resolve(kv.delete(k)),
        list: () => Promise.resolve(new Map()),
        setAlarm: () => Promise.resolve(),
        deleteAlarm: () => Promise.resolve(),
      },
      blockConcurrencyWhile: (fn: () => Promise<void>) => fn(),
      waitUntil: () => {},
    };
    const room = new f.Room(state as unknown as DurableObjectState, {} as never);
    const join = (id: string, role: 'edit' | 'view', tabScope: string | null = null) => {
      const s: Socket = {
        sent: [],
        attachment: { presenceId: id, verifiedRole: role, presence: null, tabScope },
      };
      sockets.push(s);
      room.webSocketMessage(
        wsOf(s),
        JSON.stringify({ kind: 'hello', participant: { name: id, color: '#abc', tabId: 't1' } }),
      );
      s.sent.length = 0;
      return s;
    };
    return { room, join };
  }

  const wsCache = new WeakMap<Socket, WebSocket>();
  function wsOf(s: Socket): WebSocket {
    let ws = wsCache.get(s);
    if (!ws) {
      ws = {
        send: (d: string) => void s.sent.push(d),
        serializeAttachment: (v: unknown) => void (s.attachment = v),
        deserializeAttachment: () => s.attachment,
      } as unknown as WebSocket;
      wsCache.set(s, ws);
    }
    return ws;
  }

  const nest = (depth: number) => '['.repeat(depth) + ']'.repeat(depth);
  const kinds = (s: Socket) => s.sent.map((raw) => (JSON.parse(raw) as { kind: string }).kind);

  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  describe('a frame nested past the depth cap', () => {
    it("is dropped from an Editor: no throw, and a later joiner's catch-up still comes", () => {
      const { room, join } = newRoom();
      const editor = join('a', 'edit');
      const peer = join('b', 'edit');
      const deep = `{"kind":"op","op":{"kind":"tab-meta","tabId":"t1","patch":{"x":${nest(20_000)}}}}`;
      expect(() => room.webSocketMessage(wsOf(editor), deep)).not.toThrow();
      expect(room.opLog).toHaveLength(0);
      expect(peer.sent).toHaveLength(0);
      const late = join('c', 'edit');
      expect(() =>
        room.webSocketMessage(
          wsOf(late),
          JSON.stringify({ kind: 'sync', epoch: null, lastSeq: 0 }),
        ),
      ).not.toThrow();
      expect(kinds(late)).toEqual(['catchup']);
    });

    it('is dropped from a Viewer without a throw', () => {
      const { room, join } = newRoom();
      const viewer = join('a', 'view');
      const deep = `{"kind":"op","op":{"kind":"cursor","tabId":"t1","x":1,"y":1,"z":${nest(20_000)}}}`;
      expect(() => room.webSocketMessage(wsOf(viewer), deep)).not.toThrow();
    });

    it('a frame that is JSON but no record is dropped without a throw', () => {
      const { room, join } = newRoom();
      const editor = join('a', 'edit');
      for (const raw of ['null', '5', '[]']) {
        expect(() => room.webSocketMessage(wsOf(editor), raw)).not.toThrow();
      }
    });

    it('an op frame whose op is no object is dropped without a throw', () => {
      const { room, join } = newRoom();
      const editor = join('a', 'edit');
      const viewer = join('b', 'view');
      for (const ws of [editor, viewer]) {
        for (const raw of [
          '{"kind":"op"}',
          '{"kind":"op","op":null}',
          '{"kind":"op","op":7}',
          '{"kind":"op","op":[]}',
        ]) {
          expect(() => room.webSocketMessage(wsOf(ws), raw), raw).not.toThrow();
        }
      }
      expect(room.opLog).toHaveLength(0);
    });
  });

  // A tab list whose entries are not tabs: the room redacts it for a tab-scoped session, and read each entry's id, so the
  // op threw on its way to the scoped socket after it was logged, and every later catch-up of a scoped session threw too.
  describe('a meta op whose tab list holds no tabs', () => {
    it('reaches nobody scoped, and leaves the scoped catch-up working', () => {
      const { room, join } = newRoom();
      const editor = join('a', 'edit');
      const scoped = join('s', 'edit', 't1');
      const op = {
        kind: `${f.item}-meta`,
        name: 'D',
        tabs: [null, 7, { id: 't1', name: 'T', orderIndex: 0 }],
      };
      expect(() =>
        room.webSocketMessage(wsOf(editor), JSON.stringify({ kind: 'op', op })),
      ).not.toThrow();
      vi.advanceTimersByTime(1000);
      expect(kinds(scoped)).not.toContain('op');
      scoped.sent.length = 0;
      expect(() =>
        room.webSocketMessage(
          wsOf(scoped),
          JSON.stringify({ kind: 'sync', epoch: null, lastSeq: 0 }),
        ),
      ).not.toThrow();
      expect(kinds(scoped)).toEqual(['catchup']);
    });
  });
}

export type RoomSocket = { sent: string[]; attachment: unknown };

/** A room with stand-in sockets, each joined at a role; what one was sent is in its `sent`. */
export function viewerRoom<R extends Room>(f: {
  Room: RoomClass<R>;
  /** The item id's field in a socket's attachment: `documentId`, `designId`. */
  idKey: string;
}) {
  const sockets: RoomSocket[] = [];
  const kv = new Map<string, unknown>();
  const cache = new WeakMap<RoomSocket, WebSocket>();
  const wsOf = (s: RoomSocket): WebSocket => {
    let ws = cache.get(s);
    if (!ws) {
      ws = {
        send: (d: string) => void s.sent.push(d),
        serializeAttachment: (v: unknown) => void (s.attachment = v),
        deserializeAttachment: () => s.attachment,
      } as unknown as WebSocket;
      cache.set(s, ws);
    }
    return ws;
  };
  const state = {
    acceptWebSocket: () => {},
    getWebSockets: () => sockets.map(wsOf),
    storage: {
      get: (k: string) => Promise.resolve(kv.get(k)),
      put: (k: string, v: unknown) => Promise.resolve(void kv.set(k, v)),
      delete: (k: string) => Promise.resolve(kv.delete(k)),
      list: () => Promise.resolve(new Map()),
      setAlarm: () => Promise.resolve(),
      deleteAlarm: () => Promise.resolve(),
    },
    blockConcurrencyWhile: (fn: () => Promise<void>) => fn(),
    waitUntil: () => {},
  };
  const room = new f.Room(state as unknown as DurableObjectState, {} as never);
  const join = (
    id: string,
    role: 'view' | 'participate' | 'edit',
    extra: { collabKey?: string; isOwner?: boolean } = {},
  ) => {
    const s: RoomSocket = {
      sent: [],
      attachment: {
        presenceId: id,
        verifiedRole: role,
        presence: { id, key: `key-${id}`, name: id, color: '#abc', role },
        [f.idKey]: 'd1',
        ...extra,
      },
    };
    sockets.push(s);
    return s;
  };
  const send = async (from: RoomSocket, msg: unknown) => {
    room.webSocketMessage(wsOf(from), JSON.stringify(msg));
    await new Promise((r) => setTimeout(r, 0));
  };
  return { join, send, room, wsOf };
}

/** The ids a Viewer sees in the realtime room (each product's docs/specs/013-workspace/share-roles.md "Ids a Viewer
 *  sees", Work Tracker 1451): every op frame a Viewer's socket receives, live or in a catch-up, names people without
 *  their account or guest ids, except the Viewer's own; a Participant's, an Editor's and the owner's frames carry every
 *  id. */
export function describeViewerIds(f: {
  Room: RoomClass;
  /** The item id's field in a socket's attachment: `documentId`, `designId`. */
  idKey: string;
  /** The stored tab the product's mocked `getTabRow` answers. */
  store: { data: string | null };
}): void {
  const ALICE = 'user_alice';
  const BOB = 'guest_00000000-0000-4000-8000-00000000b0b0';

  const newRoom = () => viewerRoom(f);

  const assigned = {
    id: 'box',
    type: 'shape',
    shape: 'rectangle',
    x: 0,
    y: 0,
    width: 100,
    height: 80,
    label: 'Ship it',
    action: {
      id: 'x1',
      name: 'Ship it',
      description: '',
      assignee: { userId: ALICE, name: 'Alice' },
      teamId: null,
      assignerId: BOB,
      assignerName: 'Bob',
      status: 'open',
      createdAt: 1,
      updatedAt: 1,
    },
  };
  const update = { kind: 'el', tabId: 't1', op: { kind: 'update', element: assigned } };

  const opFrames = (s: RoomSocket) =>
    s.sent.map((f) => JSON.parse(f) as { kind: string }).filter((f) => f.kind === 'op');
  const lastAction = (s: RoomSocket) =>
    (opFrames(s).at(-1) as unknown as { op: { op: { element: typeof assigned } } }).op.op.element
      .action;

  beforeEach(() => {
    f.store.data = JSON.stringify({ elements: [{ ...assigned, action: undefined }] });
  });

  describe('the ids a Viewer sees', () => {
    it('hides other people from a Viewer, and hands Participants, Editors and the owner every id', async () => {
      const { join, send } = newRoom();
      const editor = join('E', 'edit', { isOwner: true });
      const viewer = join('V', 'view', { collabKey: 'c'.repeat(32) });
      const participant = join('P', 'participate');
      const otherEditor = join('E2', 'edit');
      await send(editor, { kind: 'op', op: update });
      expect(lastAction(viewer).assignee).toEqual({ userId: 'hidden', name: 'Alice' });
      expect(lastAction(viewer).assignerId).toBe('hidden');
      expect(lastAction(viewer).assignerName).toBe('Bob');
      for (const s of [participant, otherEditor]) {
        expect(lastAction(s).assignee.userId).toBe(ALICE);
        expect(lastAction(s).assignerId).toBe(BOB);
      }
    });

    // For You: the room holds no id, so a Viewer's own is the one whose collab key the session holds.
    it('keeps a signed-in Viewer own id, so For You still finds their action', async () => {
      const { join, send } = newRoom();
      const editor = join('E', 'edit');
      const alice = join('A', 'view', { collabKey: await collabKeyFor(ALICE) });
      await send(editor, { kind: 'op', op: update });
      expect(lastAction(alice).assignee.userId).toBe(ALICE);
      expect(lastAction(alice).assignerId).toBe('hidden');
    });

    it('hides people in a Viewer catch-up too, and leaves an Editor one whole', async () => {
      const { join, send } = newRoom();
      const editor = join('E', 'edit');
      await send(editor, { kind: 'op', op: update });
      const late = join('L', 'view');
      const lateEditor = join('LE', 'edit');
      await send(late, { kind: 'sync', epoch: null, lastSeq: 0 });
      await send(lateEditor, { kind: 'sync', epoch: null, lastSeq: 0 });
      const catchup = (s: RoomSocket) =>
        JSON.stringify(
          s.sent.map((f) => JSON.parse(f) as { kind: string }).find((f) => f.kind === 'catchup'),
        );
      expect(catchup(late)).toContain('Alice');
      expect(catchup(late)).not.toContain(ALICE);
      expect(catchup(late)).not.toContain(BOB);
      expect(catchup(lateEditor)).toContain(ALICE);
    });

    it('passes a frame that names nobody to a Viewer as it was', async () => {
      const { join, send } = newRoom();
      const editor = join('E', 'edit');
      const viewer = join('V', 'view');
      const plain = {
        kind: 'el',
        tabId: 't1',
        op: { kind: 'update', element: { ...assigned, action: undefined } },
      };
      await send(editor, { kind: 'op', op: plain });
      expect(JSON.stringify(opFrames(viewer).at(-1))).toContain('Ship it');
    });
  });
}
