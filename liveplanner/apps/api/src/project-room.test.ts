import { describeLiveEmbedPictures } from '@liveworkspace/api-core/testing/embed-pictures-suite';
import { describeRoomAgents } from '@liveworkspace/api-core/testing/room-agents-suite';
import { describeRoomFanout } from '@liveworkspace/api-core/testing/room-fanout-suite';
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
import { MAX_TAB_ID_LEN } from './project-room-rules';
import { describe, expect, it, vi } from 'vitest';
import {
  PROJECT_FORMAT,
  ROOM_FRAME_MAX_BYTES,
  ROOM_MAX_CONNECTIONS,
  ROOM_FULL_CLOSE,
  type ItemsRoomOp,
  MUTATION_OP_KINDS,
  PRESENCE_OP_KINDS,
  ROOM_OP_KINDS,
  SYSTEM_OP_KINDS,
} from '@liveplanner/api-schema';
import {
  ITEM_FIELDS_BYTES,
  mergeItemChanges,
  type Item,
  type ItemStoreState,
} from '@liveplanner/items';
import type { RoomIncoming } from '@liveplanner/api-schema';
import { PlanRoom } from './plan-room/plan-room';
import { PURGED_KEY } from './plan-room/plan-room-purged';
import { OP_LOG_MAX_BYTES } from './plan-room/op-log';
import type { Env } from './types';

// What the room sent a socket, read as the messages the room speaks.
const received = (ws: FakeSocket): RoomIncoming[] =>
  ws.sent.map((raw) => JSON.parse(raw) as RoomIncoming);
const receivedOf = <K extends RoomIncoming['kind']>(ws: FakeSocket, kind: K) =>
  received(ws).filter((m): m is Extract<RoomIncoming, { kind: K }> => m.kind === kind);

const kit = roomKit({
  item: 'project',
  store: 'plan',
  makeRoom: (state, env) => new PlanRoom(state as unknown as DurableObjectState, env as Env),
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
      null,
      false,
      false,
      s.collabKey ?? null,
      s.reactionPerson ?? null,
      s.apiToken ?? null,
    ),
  namesFromHello: true,
  attachment: { tabShowsAll: false },
  storage: { sql: { exec: () => ({ toArray: () => [] }) } },
});
const { newRoom, scopedSession, seedSession } = kit;

describeLiveEmbedPictures(kit);
const EDITOR_ONLY = ['drag-preview', 'focus-here'];
const PRESENCE_BODIES: Record<string, object> = { viewport: { pan: { x: 0, y: 0 }, zoom: 1 } };

describeRoomFanout(kit, {
  format: { format: PROJECT_FORMAT },
  keptAfterPurge: [PURGED_KEY],
  counted: 'Project',
  MAX_TAB_ID_LEN,
});
describeRoomRoles(kit, {
  kinds: { MUTATION_OP_KINDS, PRESENCE_OP_KINDS, ROOM_OP_KINDS, SYSTEM_OP_KINDS },
  withheld: [...EDITOR_ONLY, 'follow', 'card-release'],
  audited: [EDITOR_ONLY],
  presenceBody: (kind) => PRESENCE_BODIES[kind] ?? { x: 1, y: 2 },
  drawn: 'square',
});
describeRoomOrder(kit, { ledgerKeeps: 'answers', shape: 'square' });
describeRoomScope(kit, { workbenches: true, comments: true, knowsPictures: false });
describeRoomAgents(kit, {
  locks: null,
  viewersHold: true,
  components: false,
  shape: 'square',
});

describe('PlanRoom /broadcast endpoint', () => {
  it('sequences an `ordered` system op into the catch-up log (docs/specs/026-plan/items.md)', async () => {
    const { room, state } = newRoom();
    const a = makeSocket();
    seedSession(state, a, presence('p-a', 'view'));
    const op = { kind: 'items', upserts: [], removed: [], rev: 1 };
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

  // docs/specs/026-plan/blueprints/item-store.md "Live: room op" (Work Tracker 986): 200 full cards are about 12.5 MiB.
  it('relays 200 full 64 KiB cards in ordered frames under 1 MiB, and every client converges', async () => {
    const { room, state } = newRoom();
    const clients = [makeSocket(), makeSocket(), makeSocket()];
    clients.forEach((c, n) => seedSession(state, c, presence(`p-${n}`, n === 0 ? 'edit' : 'view')));
    const big = (n: number) =>
      ({
        id: `id${n}`,
        type: 'task',
        key: n,
        rank: `a${n}`,
        fields: { title: `Card ${n}`, description: 'é'.repeat(ITEM_FIELDS_BYTES / 2 - 64) },
        rev: 2,
        createdAt: 1,
        updatedAt: 2,
      }) as unknown as Item;
    const upserts = Array.from({ length: 200 }, (_, n) => big(n + 1));
    const op = { kind: 'items', upserts, removed: ['gone'], rev: 7 };
    expect(new TextEncoder().encode(JSON.stringify(op)).length).toBeGreaterThan(12 * 1024 * 1024);
    await room.fetch(
      new Request('https://room/broadcast', {
        method: 'POST',
        body: JSON.stringify({ ordered: true, op }),
      }),
    );
    const start: ItemStoreState = { items: [{ ...big(999), id: 'gone' }], rev: 6, nextKey: 1 };
    for (const c of clients) {
      for (const raw of c.sent)
        expect(new TextEncoder().encode(raw).length).toBeLessThanOrEqual(ROOM_FRAME_MAX_BYTES);
      const frames = receivedOf(c, 'op') as unknown as { seq: number; op: ItemsRoomOp }[];
      expect(frames.length).toBeGreaterThan(1);
      // In order, one seq after another, each at the write's rev and never empty; the removal comes last.
      expect(frames.map((f) => f.seq)).toEqual(frames.map((_, n) => n + 1));
      for (const f of frames) {
        expect(f.op.rev).toBe(7);
        expect(f.op.upserts.length + f.op.removed.length).toBeGreaterThan(0);
      }
      expect(frames.flatMap((f) => f.op.upserts.map((i) => i.id))).toEqual(
        upserts.map((i) => i.id),
      );
      expect(frames.at(-1)!.op.removed).toEqual(['gone']);
      const end = frames.reduce(
        (store, f) => mergeItemChanges(store, f.op.upserts, f.op.removed, f.op.rev),
        start,
      );
      expect(end.rev).toBe(7);
      expect(end.items.map((i) => i.id).sort()).toEqual(upserts.map((i) => i.id).sort());
    }
    // A client back from a blip catches up in order; one that missed all of it is told to re-fetch.
    const parts = room.seq;
    const near = makeSocket();
    seedSession(state, near, presence('p-near', 'view'));
    room.webSocketMessage(
      asWs(near),
      JSON.stringify({ kind: 'sync', epoch: room.epoch, lastSeq: parts - 1 }),
    );
    expect(receivedOf(near, 'catchup')[0]).toMatchObject({ resync: false, seq: parts });
    expect(receivedOf(near, 'catchup')[0]!.ops.map((o) => o.seq)).toEqual([parts]);
    const far = makeSocket();
    seedSession(state, far, presence('p-far', 'view'));
    room.webSocketMessage(
      asWs(far),
      JSON.stringify({ kind: 'sync', epoch: room.epoch, lastSeq: 0 }),
    );
    expect(receivedOf(far, 'catchup')[0]).toMatchObject({ resync: true, ops: [], seq: parts });
  });

  // docs/specs/026-plan/blueprints/item-store.md "Catch-up log cap" (Work Tracker 1231): by count alone, 256 split
  // parts of about 1 MiB each would sit in the room's memory.
  it('holds a burst of large writes under the catch-up log byte cap, and clients still converge', async () => {
    const { room, state } = newRoom();
    const live = makeSocket();
    seedSession(state, live, presence('p-live', 'view'));
    const card = (n: number, rev: number) =>
      ({
        id: `id${n}`,
        type: 'task',
        key: n,
        rank: `a${n}`,
        fields: { title: `Card ${n} v${rev}`, description: 'é'.repeat(ITEM_FIELDS_BYTES / 2 - 64) },
        rev,
        createdAt: 1,
        updatedAt: rev,
      }) as unknown as Item;
    // Four writes of 100 full cards each, the same cards each time at a higher rev: about 25 MiB of UTF-8 (13 Mi characters).
    const revs = [2, 3, 4, 5];
    for (const rev of revs) {
      const upserts = Array.from({ length: 100 }, (_, n) => card(n + 1, rev));
      await room.fetch(
        new Request('https://room/broadcast', {
          method: 'POST',
          body: JSON.stringify({ ordered: true, op: { kind: 'items', upserts, removed: [], rev } }),
        }),
      );
    }
    const frames = receivedOf(live, 'op') as unknown as { seq: number; op: ItemsRoomOp }[];
    const relayed = live.sent.reduce((sum, raw) => sum + raw.length, 0);
    expect(relayed).toBeGreaterThan(3 * OP_LOG_MAX_BYTES);
    // The log keeps the newest parts only, within the cap, by the same measure as the frames it relayed.
    const logged = room.opLog.reduce(
      (sum, e) =>
        sum +
        JSON.stringify({ kind: 'op', from: e.from, op: e.op, seq: e.seq, epoch: room.epoch })
          .length,
      0,
    );
    expect(logged).toBeLessThanOrEqual(OP_LOG_MAX_BYTES);
    expect(room.opLog.length).toBeGreaterThan(0);
    expect(room.opLog.length).toBeLessThan(frames.length);
    expect(room.opLog.at(-1)!.seq).toBe(room.seq);
    const start: ItemStoreState = { items: [], rev: 1, nextKey: 1 };
    const apply = (store: ItemStoreState, ops: ItemsRoomOp[]) =>
      ops.reduce((s, op) => mergeItemChanges(s, op.upserts, op.removed, op.rev), store);
    // The live client converges on the last write.
    const end = apply(
      start,
      frames.map((f) => f.op),
    );
    expect(end.rev).toBe(5);
    expect(end.items).toHaveLength(100);
    expect(end.items.every((i) => i.rev === 5)).toBe(true);
    // A client back from a blip one part short replays it and lands on the same state.
    const near = makeSocket();
    seedSession(state, near, presence('p-near', 'view'));
    room.webSocketMessage(
      asWs(near),
      JSON.stringify({ kind: 'sync', epoch: room.epoch, lastSeq: room.seq - 1 }),
    );
    const catchup = receivedOf(near, 'catchup')[0]!;
    expect(catchup.resync).toBe(false);
    const replayed = catchup.ops.map((o) => o.op as ItemsRoomOp);
    expect(
      apply(
        apply(
          start,
          frames.slice(0, -1).map((f) => f.op),
        ),
        replayed,
      ),
    ).toEqual(end);
    // One that fell behind the trimmed log is told to re-fetch.
    const far = makeSocket();
    seedSession(state, far, presence('p-far', 'view'));
    const behind = room.opLog[0]!.seq - 2;
    room.webSocketMessage(
      asWs(far),
      JSON.stringify({ kind: 'sync', epoch: room.epoch, lastSeq: behind }),
    );
    expect(receivedOf(far, 'catchup')[0]).toMatchObject({ resync: true, ops: [] });
  });

  it('relays an items op that fits as one frame, as before', async () => {
    const { room, state } = newRoom();
    const a = makeSocket();
    seedSession(state, a, presence('p-a', 'view'));
    const op = { kind: 'items', upserts: [], removed: ['x'], rev: 3 };
    await room.fetch(
      new Request('https://room/broadcast', {
        method: 'POST',
        body: JSON.stringify({ ordered: true, op }),
      }),
    );
    expect(receivedOf(a, 'op').map((f) => f.op)).toEqual([op]);
  });
});

// docs/specs/015-api/api.md "A room holds 100 connections".
describe('PlanRoom connection cap', () => {
  it('turns connection 101 away with ROOM_FULL_CLOSE, and seats it once someone leaves', () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const { room, state } = newRoom();
    for (let i = 0; i < ROOM_MAX_CONNECTIONS; i += 1)
      room.acceptSession(asWs(makeSocket()), 'edit');
    expect(state.sockets).toHaveLength(ROOM_MAX_CONNECTIONS);
    const late = Object.assign(makeSocket(), {
      accepted: false,
      closed: undefined as [number, string] | undefined,
      accept() {
        late.accepted = true;
      },
      close(code: number, reason: string) {
        late.closed = [code, reason];
      },
    });
    room.acceptSession(asWs(late), 'edit');
    expect(late.accepted).toBe(true);
    expect(late.closed).toEqual([ROOM_FULL_CLOSE, 'room-full']);
    expect(late.attachment).toBeNull();
    expect(state.sockets).toHaveLength(ROOM_MAX_CONNECTIONS);
    state.sockets.pop();
    const next = makeSocket();
    room.acceptSession(asWs(next), 'edit');
    expect(state.sockets).toContain(asWs(next));
  });
});

describe('PlanRoom op-role enforcement', () => {
  // Drive a fully-connected session (hello sent) at a given verified
  // role, returning a `sendOp` that pushes an op frame from it.
  function connect(room: PlanRoom, id: string, role?: 'edit' | 'participate' | 'view') {
    const ws = makeSocket();
    room.acceptSession(asWs(ws), role);
    sendFrame(room, ws, { kind: 'hello', participant: { id, name: id, color: '#000' } });
    return {
      ws,
      sendOp: () => sendFrame(room, ws, { kind: 'op', op: { kind: 'move', id, x: 1 } }),
    };
  }

  it('keeps presence out of the catch-up log entirely', () => {
    // Every ordered op costs a `seq` and a slot in the 256-entry log, so a
    // presence stream logged at cursor rates would push `floor` past every real
    // mutation and the next reconnecting peer would get `resync` and re-hydrate
    // from D1.
    const { room } = newRoom();
    const editor = connect(room, 'editor', 'edit');
    sendFrame(room, editor.ws, {
      kind: 'op',
      op: { kind: 'el', tabId: 't', op: { kind: 'remove', id: 'a' } },
    });
    for (let i = 0; i < 5; i++) {
      sendFrame(room, editor.ws, {
        kind: 'op',
        op: { kind: 'cursor', tabId: 't', x: i, y: i },
      });
    }

    // A peer that has seen nothing asks for the delta. It should be the one
    // real mutation, with the cursors consuming neither a seq nor a slot.
    const back = connect(room, 'back', 'edit');
    sendFrame(room, back.ws, { kind: 'sync', epoch: room.epoch, lastSeq: 0 });
    type Catchup = { kind: string; resync: boolean; seq: number; ops: { op: { kind: string } }[] };
    const catchup = back.ws.sent
      .map((s) => JSON.parse(s) as Catchup)
      .filter((m) => m.kind === 'catchup')
      .at(-1)!;
    expect(catchup.resync).toBe(false);
    expect(catchup.seq).toBe(1);
    expect(catchup.ops.map((o) => o.op.kind)).toEqual(['el']);
  });
});

describe('PlanRoom collaboration ledger (docs/specs/012-collaboration/collab-race-hardening.md phase 3)', () => {
  // An editor answers only under the collab key pinned on its session (docs/specs/013-workspace/share-roles.md
  // "The collab key"), so each answering person is an editor of their own.
  const A = 'a'.repeat(32);
  const B = 'b'.repeat(32);
  function editor(room: PlanRoom, key = A) {
    const ws = makeSocket();
    room.acceptSession(
      asWs(ws),
      'edit',
      null,
      null,
      null,
      null,
      null,
      null,
      null,
      false,
      false,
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
  const ledger = async (room: PlanRoom, epoch = room.epoch) =>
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
    const woken = new PlanRoom(state as unknown as DurableObjectState);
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

// docs/specs/013-workspace/tab-scoped-share-links.md, Realtime. A session admitted on a link scoped to tab
// t2 receives nothing about t1, can't change t1, and is shut out when its
// link is revoked or rescoped.
describe('PlanRoom tab-scoped sessions', () => {
  const ops = (ws: FakeSocket) => receivedOf(ws, 'op').map((m) => m.op);

  it('drops a scoped Editor adding a board or renaming its tab, and relays its content', () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const { room, state } = newRoom();
    const owner = makeSocket();
    const scoped = makeSocket();
    scopedSession(state, owner, presence('p-o', 'edit'), null);
    scopedSession(state, scoped, presence('p-s', 'edit'), 't2');
    const view = { id: 'v', type: 'shape', shape: 'plan-view', planView: { view: 'gantt' } };
    const sticky = { id: 's', type: 'sticky', text: 'hi', x: 0, y: 0, width: 10, height: 10 };
    sendFrame(room, scoped, {
      kind: 'op',
      op: { kind: 'el', tabId: 't2', op: { kind: 'add', element: view, at: 0 } },
    });
    sendFrame(room, scoped, {
      kind: 'op',
      op: { kind: 'tab-meta', tabId: 't2', patch: { name: 'Mine' } },
    });
    expect(ops(owner)).toEqual([]);
    sendFrame(room, scoped, {
      kind: 'op',
      op: { kind: 'el', tabId: 't2', op: { kind: 'add', element: sticky, at: 0 } },
    });
    expect(ops(owner)).toEqual([
      { kind: 'el', tabId: 't2', op: { kind: 'add', element: sticky, at: 0 } },
    ]);
  });
});

describe('PlanRoom follows (docs/specs/012-collaboration/follow-me-viewport.md "Wire")', () => {
  function join(room: PlanRoom, name: string, role: 'edit' | 'view' = 'edit') {
    const ws = makeSocket();
    room.acceptSession(asWs(ws), role);
    sendFrame(room, ws, { kind: 'hello', participant: { id: `p-${name}`, name, color: '#abc' } });
    return ws;
  }

  it('keeps a follow, never relays it, and tells only the person followed', () => {
    const { room } = newRoom();
    const a = join(room, 'A');
    const b = join(room, 'B', 'view');
    const c = join(room, 'C');
    const aId = storedPresence(a)!.id;
    sendFrame(room, b, { kind: 'op', op: { kind: 'follow', target: aId } });
    expect(receivedOf(a, 'followers').at(-1)).toEqual({
      kind: 'followers',
      ids: [storedPresence(b)!.id],
    });
    expect(receivedOf(c, 'followers')).toEqual([]);
    expect(
      [...received(a), ...received(c)].some(
        (m) => m.kind === 'op' && (m.op as { kind?: string }).kind === 'follow',
      ),
    ).toBe(false);
    sendFrame(room, b, { kind: 'op', op: { kind: 'follow', target: null } });
    expect(receivedOf(a, 'followers').at(-1)).toEqual({ kind: 'followers', ids: [] });
  });

  it('tells the person followed when a follower leaves', () => {
    const { room } = newRoom();
    const a = join(room, 'A');
    const b = join(room, 'B');
    sendFrame(room, b, { kind: 'op', op: { kind: 'follow', target: storedPresence(a)!.id } });
    // The fake never prunes the closing socket: the room leaves it out itself.
    room.webSocketClose(asWs(b));
    expect(receivedOf(a, 'followers').at(-1)).toEqual({ kind: 'followers', ids: [] });
  });
});

describe('PlanRoom card lock release (docs/specs/012-collaboration/README.md "The card lock")', () => {
  function join(room: PlanRoom, name: string, role: 'edit' | 'view' = 'edit') {
    const ws = makeSocket();
    room.acceptSession(asWs(ws), role);
    sendFrame(room, ws, { kind: 'hello', participant: { id: `p-${name}`, name, color: '#abc' } });
    return ws;
  }

  it("tells the holder alone of an Editor's release, and drops a Viewer's", () => {
    const { room } = newRoom();
    const a = join(room, 'A');
    const b = join(room, 'B');
    const v = join(room, 'V', 'view');
    const holder = storedPresence(b)!.id;
    sendFrame(room, v, { kind: 'op', op: { kind: 'card-release', itemId: 'c1', holder } });
    expect(receivedOf(b, 'card-released')).toEqual([]);
    sendFrame(room, a, { kind: 'op', op: { kind: 'card-release', itemId: 'c1', holder } });
    expect(receivedOf(b, 'card-released')).toEqual([
      { kind: 'card-released', itemId: 'c1', by: storedPresence(a)!.id },
    ]);
    expect(receivedOf(v, 'card-released')).toEqual([]);
    expect(
      received(v).some(
        (m) => m.kind === 'op' && (m.op as { kind?: string }).kind === 'card-release',
      ),
    ).toBe(false);
  });
});
