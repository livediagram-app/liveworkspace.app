import type { ItemEvent, ItemRule, ItemRuleBody } from '@liveworkspace/automations/item';
import {
  holdRoomState,
  queuedEvents,
  storedRuns,
  testRuleBody,
  testSocket,
  type TestSocket,
} from '@liveworkspace/automations/testing/room-world';
import { nodeDurableState } from '@liveworkspace/index-app/testing';
import type { DatabaseSync } from 'node:sqlite';
import type { Bound, TestElement } from './bindings';

// One item's real room on node:sqlite (the Durable Object's state over @liveworkspace/index-app's test state), driven
// as the worker drives it: `route` with the identity and the index's grant the worker would have settled, so a test
// picks who is calling by role. No accounts, index or email is configured unless a test hands one in, so nothing
// leaves the process.

export const DOC = 'doc-1';
export const ANA = 'user_ana';
export const BEN = 'user_ben';

type Level = 'edit' | 'participate' | 'view';

export type Who = {
  // The account or guest id; null for a link visitor with no identity.
  id?: string | null;
  level?: Level;
  // The one tab a tab-scoped link opens.
  tab?: string | null;
  guest?: boolean;
  token?: { readOnly?: boolean; name?: string };
  // No grant at all.
  stranger?: boolean;
};

/** The caller as the worker would have resolved them, with the index's grant on the item. */
export function identityOf(who: Who = {}, itemId = DOC) {
  const id = who.id === undefined ? ANA : who.id;
  const account = id !== null && !who.guest;
  const grant = who.stranger
    ? null
    : {
        item: itemId,
        level: who.level ?? ('edit' as const),
        tab: who.tab ?? null,
        sub: id ?? 'link:code',
        team: null,
        owner: ANA,
        exp: Math.floor(Date.now() / 1000) + 600,
        shareCode: who.tab || who.level !== undefined ? 'code' : null,
        token: 'grant',
      };
  return {
    accountUserId: account && !who.token ? id : null,
    verifiedUserId: account ? id : null,
    accountEmail: null,
    owner: id,
    token: who.token
      ? { id: 'tok_1', readOnly: who.token.readOnly === true, name: who.token.name ?? 'Robot' }
      : null,
    workbench: null,
    bearer: null,
    teams: null,
    grant,
  };
}

/** What the world drives a room through; a test sees the product's own class. */
type DrivenRoom = {
  route: Bound<[itemId: string, request: Request, identity: unknown], Promise<Response>>;
  webSocketMessage: Bound<[ws: WebSocket, message: string], unknown>;
  acceptSession: Bound<[ws: WebSocket, level: Level, isOwner?: boolean], unknown>;
  alarm: () => Promise<void>;
};

export interface RoomWorld<Room, Env, El, Tab = { id: string; name: string; elements: El[] }> {
  room: Room;
  // A session in the room, hello said, at this share level.
  connect(level: Level, name?: string, owner?: boolean): TestSocket;
  frame(ws: TestSocket, frame: unknown): void;
  db: DatabaseSync;
  env: Env;
  // Work the room deferred (state.waitUntil), settled.
  settled(): Promise<void>;
  send(method: string, path: string, body?: unknown, who?: Who): Promise<Response>;
  // The item, started with its tabs, as its owner's.
  create(tabs?: Tab[]): Promise<void>;
  // A whole-tab save by an Editor, at the revision stored.
  saveTab(tabId: string, elements: El[], name?: string, who?: Who): Promise<Response>;
  rows(query: string, ...bindings: (string | number | null)[]): Record<string, unknown>[];
  queued(): ItemEvent[];
  // A rule saved through the routes as its Editor; answers it as stored.
  rule(body: Partial<ItemRuleBody>, who?: Who): Promise<ItemRule>;
  // The room's alarm, as the runtime would run it.
  alarm(): Promise<void>;
  runs(): Record<string, unknown>[];
}

export type WorldBinding<Room> = {
  /** The item's word in its routes. */
  item: string;
  /** The Worker's binding to its rooms. */
  binding: string;
  makeRoom: Bound<[state: DurableObjectState, env: unknown], Room>;
  /** What the item and its first tab are called, unless a test says. */
  name: string;
  tab: string;
  /** What a create says besides. */
  created?: object;
};

export function automationWorld<
  Room,
  Env,
  El = TestElement,
  Tab = { id: string; name: string; elements: El[] },
>(f: WorldBinding<Room>) {
  const { item } = f;
  const box = (id: string, label = id) =>
    ({ id, type: 'shape', shape: 'square', x: 0, y: 0, width: 120, height: 60, label }) as El;

  function roomWorld(extra: Partial<Env> = {}, itemId = DOC): RoomWorld<Room, Env, El, Tab> {
    const { state, db } = nodeDurableState(itemId);
    const { settled } = holdRoomState(state);
    const held: { room?: Room } = {};
    const env = {
      // The one item: every call to a room is a call to this one.
      [f.binding]: {
        idFromName: (name: string) => ({
          name,
          equals: (o: { name?: string }) => o?.name === name,
        }),
        get: () => held.room,
      },
      ...extra,
    } as Env;
    const room = f.makeRoom(state as unknown as DurableObjectState, env);
    held.room = room;
    const driven = room as DrivenRoom;
    type World = RoomWorld<Room, Env, El, Tab>;
    const rows: World['rows'] = (query, ...bindings) => db.prepare(query).all(...bindings);
    const send: World['send'] = (method, path, body, who) =>
      driven.route(
        itemId,
        new Request(`https://api.test${path}`, {
          method,
          headers: { 'Content-Type': 'application/json' },
          ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        }),
        identityOf(who, itemId),
      );
    const frame: World['frame'] = (ws, value) =>
      void driven.webSocketMessage(ws as unknown as WebSocket, JSON.stringify(value));
    return {
      room,
      connect: (level, name = 'Ana', owner = false) => {
        const ws = testSocket();
        driven.acceptSession(ws as unknown as WebSocket, level, owner);
        frame(ws, { kind: 'hello', participant: { id: 'x', name, color: '#123456' } });
        return ws;
      },
      frame,
      db,
      env,
      settled,
      send,
      create: async (tabs = [{ id: 't1', name: f.tab, elements: [box('a')] } as Tab]) => {
        const body = { id: itemId, name: f.name, ...f.created, tabs };
        const res = await send('POST', `/api/${item}s`, body);
        if (res.status !== 201)
          throw new Error(`create answered ${res.status}: ${await res.text()}`);
      },
      saveTab: async (tabId, elements, name = f.tab, who) => {
        const stored = rows('SELECT rev FROM tabs WHERE id = ?', tabId)[0];
        return send(
          'PUT',
          `/api/${item}s/${itemId}/tabs/${tabId}`,
          { id: tabId, name, elements, rev: Number(stored?.['rev'] ?? 0) },
          who,
        );
      },
      rows,
      queued: () => queuedEvents(rows),
      rule: async (body, who) => {
        const path = `/api/${item}s/${itemId}/automations`;
        const res = await send('POST', path, testRuleBody(body), who);
        if (res.status !== 201) throw new Error(`rule answered ${res.status}: ${await res.text()}`);
        return (await res.json<{ rule: ItemRule }>()).rule;
      },
      alarm: () => driven.alarm(),
      runs: () => storedRuns(rows),
    };
  }

  return { ...f, box, roomWorld };
}

/** A room as the shared suites read it: the engine and its doors, the same on every product's. */
export type EngineRoom = {
  automations: { schedule: { wakeAt: number | null }; kinds: { size: number } };
  standing: { putAway: boolean };
  state: { storage: { get: Bound<[key: string], Promise<unknown>> } };
  requireEnv: () => object;
  joined: Bound<[itemId: string, person: string, level: Level], Promise<unknown>>;
  accessRequested: Bound<
    [itemId: string, by: { id: string; name: string; requestId?: string }],
    Promise<unknown>
  >;
  // Absent in a product that offers no approvals.
  approvalGiven?: Bound<
    [
      itemId: string,
      given: { approvalId: string; approverId: string; approverName: string | null },
    ],
    Promise<unknown>
  >;
  incomingHook: Bound<[itemId: string, ruleId: string, call: object], Promise<unknown>>;
  emailOptOut: Bound<[itemId: string, token: string], Promise<boolean>>;
  takeStanding: Bound<
    [itemId: string, standing: { archived: boolean; trashed: boolean; at: number }],
    Promise<unknown>
  >;
  takeGrantStanding: Bound<[grant: { iat: number; trashed?: boolean }], Promise<unknown>>;
  purge: Bound<[itemId: string], Promise<unknown>>;
};

export type EngineWorld = RoomWorld<EngineRoom, object, TestElement>;

/** A product's world as the shared suites use it. */
export type EngineKit = {
  item: string;
  name: string;
  tab: string;
  box: Bound<[id: string, label?: string], unknown>;
  roomWorld: Bound<[extra?: object, itemId?: string], unknown>;
};

/** The suites' item, started with two tabs and quiet logs. `more` is what the first tab holds besides its box. */
export function engineStarter(kit: EngineKit, more: () => object[] = () => []) {
  const box = kit.box as (id: string, label?: string) => TestElement;
  const roomWorld = kit.roomWorld as (extra?: object, itemId?: string) => EngineWorld;
  const started = async (first: TestElement, second: TestElement[] = [], extra: object = {}) => {
    const w = roomWorld(extra);
    await w.create([
      { id: 't1', name: kit.tab, elements: [first, ...(more() as TestElement[])] },
      { id: 't2', name: 'Deck', elements: second },
    ]);
    return w;
  };
  return { box, roomWorld, started, base: `/api/${kit.item}s/${DOC}` };
}
