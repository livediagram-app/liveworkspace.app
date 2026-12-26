import { beforeEach, describe, expect, it, vi } from 'vitest';

// "Who reads the files' text" in the realtime room (docs/specs/027-repositories/diagram-sources.md): every op that carries
// a tab's sources record reaches a session that cannot edit without its files' text, live and in a catch-up.

const { store } = vi.hoisted(() => ({
  store: { data: '{"elements":[]}', rev: 0 } as { data: string | null; rev: number },
}));
vi.mock('./db', async (orig) => ({
  ...(await orig<typeof import('./db')>()),
  getTabRow: async () =>
    store.data === null ? null : { data: store.data, rev: store.rev, updatedAt: 0 },
}));

import { DocumentRoom } from './document-room/document-room';
import { opWithSourcesHeldBack } from './room-sources';

type Socket = { sent: string[]; attachment: unknown };

function newRoom() {
  const sockets: Socket[] = [];
  const kv = new Map<string, unknown>();
  const cache = new WeakMap<Socket, WebSocket>();
  const wsOf = (s: Socket): WebSocket => {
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
  const room = new DocumentRoom(state as unknown as DurableObjectState, {} as never);
  const join = (
    id: string,
    role: 'view' | 'participate' | 'edit',
    extra: { collabKey?: string; isOwner?: boolean } = {},
  ) => {
    const s: Socket = {
      sent: [],
      attachment: {
        presenceId: id,
        verifiedRole: role,
        presence: { id, key: `key-${id}`, name: id, color: '#abc', role },
        documentId: 'd1',
        ...extra,
      },
    };
    sockets.push(s);
    return s;
  };
  const send = async (from: Socket, msg: unknown) => {
    room.webSocketMessage(wsOf(from), JSON.stringify(msg));
    await new Promise((r) => setTimeout(r, 0));
  };
  return { join, send };
}

const TEXT = 'image: registry.internal/acme';
const RECORD = {
  bridge: 'infra',
  files: [{ name: 'compose.yml', format: 'compose', hash: 'abcd1234', text: TEXT }],
  readAt: 7,
  nodes: { web: { el: 'a', note: 'drawn note' } },
  edges: {},
};

const last = (s: Socket) => s.sent.at(-1) ?? '';

beforeEach(() => {
  store.data = JSON.stringify({ elements: [] });
});

describe("DocumentRoom: the text of a tab's source files", () => {
  it.each([
    ['tab-meta', { kind: 'tab-meta', tabId: 't1', patch: { sources: RECORD } }],
    [
      'tab',
      { kind: 'tab', tabId: 't1', tab: { id: 't1', name: 'T', elements: [], sources: RECORD } },
    ],
  ])('sends a %s op with it to Editors alone, live and in a catch-up', async (_kind, op) => {
    const { join, send } = newRoom();
    const editor = join('E', 'edit', { isOwner: true });
    const other = join('E2', 'edit');
    const rest = [join('V', 'view'), join('P', 'participate')];
    await send(editor, { kind: 'op', op });
    expect(last(other)).toContain(TEXT);
    for (const s of rest) {
      expect(last(s)).toContain('compose.yml');
      expect(last(s)).toContain('abcd1234');
      expect(last(s)).not.toContain(TEXT);
      expect(last(s)).not.toContain('drawn note');
    }
    for (const role of ['view', 'participate', 'edit'] as const) {
      const late = join(`late-${role}`, role);
      await send(late, { kind: 'sync', epoch: null, lastSeq: 0 });
      const catchup = late.sent.find((f) => f.includes('"catchup"'))!;
      expect(catchup).toContain('compose.yml');
      expect(catchup.includes(TEXT)).toBe(role === 'edit');
    }
  });

  it("holds back a changeset's record and the one of a tab it created, and passes a cleared one", () => {
    const op = { kind: 'changeset', tabId: 't1', sources: RECORD, tab: { sources: RECORD } };
    const seen = JSON.stringify(opWithSourcesHeldBack(op));
    expect(seen).toContain('compose.yml');
    expect(seen).not.toContain(TEXT);
    const cleared = { kind: 'changeset', tabId: 't1', sources: null };
    expect(opWithSourcesHeldBack(cleared)).toBe(cleared);
  });
});
