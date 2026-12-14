import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DocumentRoom } from './document-room/document-room';

// Hostile frames the room must drop or survive (docs/specs/015-api/api.md "every inbound frame"). A frame nested past
// the depth cap parses, but the room could not write it back out: the sender's socket used to throw, and an Editor's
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
  const room = new DocumentRoom(state as unknown as DurableObjectState, {} as never);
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
      room.webSocketMessage(wsOf(late), JSON.stringify({ kind: 'sync', epoch: null, lastSeq: 0 })),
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
describe('a document-meta op whose tab list holds no tabs', () => {
  it('reaches nobody scoped, and leaves the scoped catch-up working', () => {
    const { room, join } = newRoom();
    const editor = join('a', 'edit');
    const scoped = join('s', 'edit', 't1');
    const op = {
      kind: 'document-meta',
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
