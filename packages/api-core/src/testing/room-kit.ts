import type { ParticipantPresence } from '@liveworkspace/api-schema/participants';
import type { Bound, ItemNoun } from './bindings';

// Fakes for an item's room (a Durable Object on the hibernation API), for the room suites and a product's own cases:
// real WebSocketPair and hibernatable sockets are not in node. They cover what a room touches: `send`, `close` and the
// attachment on a socket, the connected set, storage and the alarm on the state. Events are driven by calling the
// room's own handlers, which is what the runtime does after a hibernation wake.

export type FakeSocket = {
  send: (data: string) => void;
  serializeAttachment: (value: unknown) => void;
  deserializeAttachment: () => unknown;
  sent: string[];
  attachment: unknown;
  /** Makes the next `send()` throw, as a closed socket's does. */
  failSend?: boolean;
};

/** A socket that keeps how the room closed it. */
export type ClosableSocket = FakeSocket & { closed?: [number, string] };

export type FakeState = {
  sockets: WebSocket[];
  tags: Map<WebSocket, string[]>;
  acceptWebSocket: (ws: WebSocket, tags?: string[]) => void;
  getWebSockets: (tag?: string) => WebSocket[];
  setWebSocketAutoResponse?: (pair: unknown) => void;
  /** The storage behind it. Rooms built over one state are one room across a hibernation: same storage, new instance. */
  store: Map<string, unknown>;
  /** The room's one alarm, each time it was set; a cleared one records null. */
  alarms: (number | null)[];
  storage: {
    get: (key: string) => Promise<unknown>;
    put: (key: string, value: unknown) => Promise<void>;
    delete: (key: string) => Promise<boolean>;
    list: (opts: { prefix: string }) => Promise<Map<string, unknown>>;
    setAlarm: (when: number) => Promise<void>;
    deleteAlarm: () => Promise<void>;
    deleteAll: () => Promise<void>;
  };
  blockConcurrencyWhile: (fn: () => Promise<void>) => Promise<void>;
  /** The last blockConcurrencyWhile's work: the runtime delivers no request until it settles. */
  gate: Promise<void>;
  waitUntil: (promise: Promise<unknown>) => void;
};

/** A frame the room sent, as the suites read one back: the product's own schema types the rest. */
export type RoomFrame = {
  kind: string;
  participants: ParticipantPresence[];
  from: string;
  op: { kind: string; [field: string]: unknown };
  /** A catch-up's: what the client missed. */
  ops: { seq: number; op: { kind: string; [field: string]: unknown } }[];
  [field: string]: unknown;
};

/** What the upgrade verified of a session; what a room does not take, it is not given. */
export type Seat = {
  role?: 'edit' | 'participate' | 'view';
  isOwner?: boolean;
  tabScope?: string | null;
  shareCode?: string | null;
  personTag?: string | null;
  pairing?: string | null;
  collabKey?: string | null;
  reactionPerson?: string | null;
  apiToken?: string | null;
  name?: string | null;
};

/** A product's room, as the suites drive one. */
export type TestRoom = {
  epoch: string;
  seq: number;
  opRates: Map<WebSocket, { count: number; windowStart: number }>;
  opLog: { seq: number }[];
  agents: { live: () => { tokenId: string }[] };
  /** Whether the item's tables are known to be there, set by a case that makes its own. */
  schemaReady: boolean;
  ledger: { settled: () => Promise<unknown> };
  fetch: (request: Request) => Promise<Response>;
  alarm: () => Promise<void>;
  acceptSession: Bound<[ws: WebSocket, role?: Seat['role']], void>;
  webSocketMessage: Bound<[ws: WebSocket, data: string], unknown>;
  webSocketClose: Bound<[ws: WebSocket], unknown>;
  broadcastPresence: Bound<[], void>;
  broadcastSystemOp: Bound<[op: object], void>;
};

export type RoomBinding<R extends TestRoom> = ItemNoun & {
  makeRoom: Bound<[state: FakeState, env?: object], R>;
  /** Admits a session by the product's own argument order. */
  seat: Bound<[room: R, ws: WebSocket, seat: Seat], void>;
  /** Whether a session is named by its hello, or by what the upgrade verified of it. */
  namesFromHello: boolean;
  /** Attachment fields every session of the product's holds, besides the shared ones. */
  attachment?: object;
  /** Storage only the product's room reads. */
  storage?: object;
};

export const asWs = (s: FakeSocket) => s as unknown as WebSocket;

export const received = (ws: FakeSocket): RoomFrame[] =>
  ws.sent.map((raw) => JSON.parse(raw) as RoomFrame);
export const receivedOf = (ws: FakeSocket, kind: string): RoomFrame[] =>
  received(ws).filter((m) => m.kind === kind);

export function makeSocket(): FakeSocket {
  const sent: string[] = [];
  const socket: FakeSocket = {
    sent,
    attachment: null,
    send: (data) => {
      if (socket.failSend) throw new Error('socket closed');
      sent.push(data);
    },
    serializeAttachment: (value) => {
      socket.attachment = value;
    },
    deserializeAttachment: () => socket.attachment,
  };
  return socket;
}

export function presence(id: string, role?: 'edit' | 'participate' | 'view'): ParticipantPresence {
  return { id, name: `Name ${id}`, color: '#abc', role };
}

/** What the room persisted for this socket. */
export function storedPresence(ws: FakeSocket): ParticipantPresence | null {
  return (ws.attachment as { presence: ParticipantPresence | null }).presence;
}

export function sendFrame(
  room: Pick<TestRoom, 'webSocketMessage'>,
  ws: FakeSocket,
  frame: unknown,
): void {
  void room.webSocketMessage(asWs(ws), JSON.stringify(frame));
}

function fakeState(store: Map<string, unknown>, storage: object): FakeState {
  const state: FakeState = {
    sockets: [],
    tags: new Map(),
    acceptWebSocket: (ws, tags = []) => {
      state.sockets.push(ws);
      state.tags.set(ws, tags);
    },
    getWebSockets: (tag) =>
      tag === undefined
        ? [...state.sockets]
        : state.sockets.filter((ws) => state.tags.get(ws)?.includes(tag)),
    store,
    alarms: [],
    storage: {
      get: (key) => Promise.resolve(store.get(key)),
      put: (key, value) => {
        store.set(key, value);
        return Promise.resolve();
      },
      delete: (key) => Promise.resolve(store.delete(key)),
      list: ({ prefix }) =>
        Promise.resolve(new Map([...store].filter(([key]) => key.startsWith(prefix)))),
      setAlarm: (when) => {
        state.alarms.push(when);
        return Promise.resolve();
      },
      deleteAlarm: () => {
        state.alarms.push(null);
        return Promise.resolve();
      },
      deleteAll: () => {
        store.clear();
        return Promise.resolve();
      },
      ...storage,
    },
    blockConcurrencyWhile: (fn) => {
      state.gate = fn();
      return state.gate;
    },
    gate: Promise.resolve(),
    waitUntil: () => {},
  };
  return state;
}

/** A product's room and the ways into it, bound once per test file. */
export function roomKit<R extends TestRoom>(f: RoomBinding<R>) {
  const { item, store = item, makeRoom } = f;
  const makeState = (stored: Map<string, unknown> = new Map()) =>
    fakeState(stored, f.storage ?? {});

  function newRoom(): { room: R; state: FakeState } {
    const state = makeState();
    const room = makeRoom(state);
    // The input gate: as the runtime does, a request waits for the constructor's restore, which would
    // otherwise race it (an agent's presence written, then cleared by the restore's reload).
    const fetch = room.fetch.bind(room);
    room.fetch = async (request) => {
      await state.gate;
      return fetch(request);
    };
    return { room, state };
  }

  // A fully established session, straight into the attachment and the connected set.
  function seedSession(
    state: FakeState,
    ws: FakeSocket,
    p: ParticipantPresence | null,
    isOwner = false,
  ): void {
    ws.attachment = {
      presenceId: p?.id ?? 'pre-hello',
      verifiedRole: p?.role,
      presence: p,
      ...f.attachment,
      ...(isOwner ? { isOwner } : {}),
    };
    state.sockets.push(asWs(ws));
  }

  // One admitted on a link's code, or scoped to one tab, whose close is recorded.
  function scopedSession(
    state: FakeState,
    ws: ClosableSocket,
    p: ParticipantPresence,
    tabScope: string | null,
    shareCode: string | null = null,
    extra: object = {},
  ): void {
    ws.attachment = {
      presenceId: p.id,
      verifiedRole: p.role,
      presence: p,
      ...f.attachment,
      tabScope,
      shareCode,
      ...extra,
    };
    (ws as unknown as { close: (code: number, reason: string) => void }).close = (code, reason) => {
      ws.closed = [code, reason];
    };
    state.sockets.push(asWs(ws));
  }

  const seat = (room: R, ws: FakeSocket, s: Seat): void => f.seat(room, asWs(ws), s);
  const { namesFromHello } = f;
  return {
    item,
    store,
    makeRoom,
    makeState,
    newRoom,
    seedSession,
    scopedSession,
    seat,
    namesFromHello,
  };
}

export type RoomKit<R extends TestRoom> = ReturnType<typeof roomKit<R>>;
