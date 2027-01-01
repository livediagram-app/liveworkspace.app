import { beforeEach } from 'vitest';
import type { Bound, ItemNoun, TestElement } from './bindings';

// A Participant in the room (docs/specs/013-workspace/share-roles.md "Integrity"), driven through fake sockets over one
// stored tab that notes each write. A product's test file puts `withTabStore` in its mock of its own `db`.

/** The one stored tab: its body (null for a tab that is gone), its revision and how often it was written. */
export const tabStore: { data: string | null; rev: number; writes: number } = {
  data: '',
  rev: 0,
  writes: 0,
};

/** The product's `db` with the one stored tab under its row read and its swap. */
export const withTabStore = <M extends object>(original: M) => ({
  ...original,
  getTabRow: async () =>
    tabStore.data === null ? null : { data: tabStore.data, rev: tabStore.rev, updatedAt: 0 },
  swapTabData: async (
    _env: unknown,
    _item: string,
    _tab: string,
    expected: { rev: number },
    next: string,
  ) => {
    if (tabStore.rev !== expected.rev) return false;
    tabStore.data = next;
    tabStore.rev++;
    tabStore.writes++;
    return true;
  },
});

/** A Participant's own adder key. */
export const ME = 'a'.repeat(32);

export type ParticipantSocket = { sent: string[]; attachment: unknown };
type Room = { webSocketMessage: Bound<[ws: WebSocket, data: string], unknown> };

const box = { x: 0, y: 0, width: 100, height: 80 };
export const sticky = (id: string, extra: Record<string, unknown> = {}): TestElement => ({
  id,
  type: 'sticky',
  ...box,
  label: 'x',
  ...extra,
});

function asWs(s: ParticipantSocket): WebSocket {
  return {
    send: (d: string) => void s.sent.push(d),
    serializeAttachment: (v: unknown) => void (s.attachment = v),
    deserializeAttachment: () => s.attachment,
    __socket: s,
  } as unknown as WebSocket;
}

// The room compares sockets by identity, so every frame from one fake must come through one WebSocket object.
const wsCache = new WeakMap<ParticipantSocket, WebSocket>();
export function wsOf(s: ParticipantSocket): WebSocket {
  let ws = wsCache.get(s);
  if (!ws) {
    ws = asWs(s);
    wsCache.set(s, ws);
  }
  return ws;
}

export const frames = (s: ParticipantSocket) =>
  s.sent.map((f) => JSON.parse(f) as Record<string, unknown>);
export const ops = (s: ParticipantSocket) => frames(s).filter((f) => f.kind === 'op');
export const storedElements = () =>
  (JSON.parse(tabStore.data!) as { elements: TestElement[] }).elements;
export const settle = () => new Promise((r) => setTimeout(r, 0));

export async function send(room: Room, from: ParticipantSocket, op: unknown, ref?: number) {
  void room.webSocketMessage(
    wsOf(from),
    JSON.stringify({ kind: 'op', op, ...(ref ? { ref } : {}) }),
  );
  await settle();
}

/** A product's room for sessions already admitted, over a tab holding `col` (a shape) and `ed` (a sticky) that is put
 *  back before each test. */
export function participantRoom<R extends Room>(
  f: Pick<ItemNoun, 'item'> & {
    makeRoom: Bound<[state: DurableObjectState, env: never], R>;
    /** A shape the product draws. */
    shape: string;
  },
) {
  const shape = (id: string, extra: Record<string, unknown> = {}): TestElement => ({
    id,
    type: 'shape',
    shape: f.shape,
    ...box,
    label: 'Column',
    ...extra,
  });

  beforeEach(() => {
    tabStore.data = JSON.stringify({ elements: [shape('col'), sticky('ed')] });
    tabStore.writes = 0;
  });

  function newRoom() {
    const sockets: ParticipantSocket[] = [];
    const kv = new Map<string, unknown>();
    const state = {
      acceptWebSocket: () => {},
      // Every socket through one WebSocket object each, since the room compares them by identity.
      getWebSockets: () => sockets.map(wsOf),
      storage: {
        get: (k: string) => Promise.resolve(kv.get(k)),
        put: (k: string, v: unknown) => Promise.resolve(void kv.set(k, v)),
        delete: (k: string) => Promise.resolve(kv.delete(k)),
        list: ({ prefix }: { prefix: string }) =>
          Promise.resolve(new Map([...kv].filter(([k]) => k.startsWith(prefix)))),
        setAlarm: () => Promise.resolve(),
        deleteAlarm: () => Promise.resolve(),
      },
      blockConcurrencyWhile: (fn: () => Promise<void>) => fn(),
      waitUntil: () => {},
    };
    const room = f.makeRoom(state as unknown as DurableObjectState, {} as never);
    const join = (
      id: string,
      role: 'view' | 'participate' | 'edit',
      adderKey: string | null = null,
    ) => {
      const s: ParticipantSocket = {
        sent: [],
        attachment: {
          presenceId: id,
          verifiedRole: role,
          presence: { id, key: `key-${id}`, name: id, color: '#abc', role },
          adderKey,
          [`${f.item}Id`]: 'd1',
        },
      };
      sockets.push(s);
      return s;
    };
    return { room, join };
  }
  return { newRoom, shape };
}
