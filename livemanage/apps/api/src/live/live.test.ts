// Live updates through the whole Worker, from a change made by anyone to the word an open page hears (livemanage/docs/specs/
// 015-api/api.md "Live updates"). The platform's index is a stand-in that keeps what it is told and calls this app back, as
// the real one does.
import { holdRoomState } from '@liveworkspace/automations/testing/room-world';
import { sealRoomTicket } from '@liveworkspace/index-app';
import { IndexError } from '@liveworkspace/index-client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CATCHUP, roomState } from '../person/testing';
import type { Env } from '../types';

type Row = {
  id: string;
  ownerId: string;
  teamId: string | null;
  title: string;
  trashed: boolean;
  archived: boolean;
  summary: object;
};
const world = vi.hoisted(() => ({
  items: new Map<string, Row>(),
  /** `<person> <item>` to the share link they came in by. */
  links: new Map<string, string>(),
  /** What a pass lets its holder do, and the password it asks for. */
  pass: { level: 'view', password: null as string | null },
  teams: {} as Record<string, string[]>,
  /** The index calling this app. */
  callApp: async (_id: string, _door: string, _body: object): Promise<void> => {},
  down: false,
  pushes: 0,
}));

vi.mock('../accounts', async (original) => ({
  ...(await original<typeof import('../accounts')>()),
  getPersonIdentity: async (_env: Env, request: Request) => {
    const [, name] = (request.headers.get('Authorization') ?? '').split(' ');
    if (!name || name.startsWith('lwt_')) return null;
    const teams = Object.entries(world.teams)
      .filter(([, members]) => members.includes(`user_${name}`))
      .map(([id]) => ({ id, name: id, role: 'member' }));
    return { kind: 'account', email: null, userId: `user_${name}`, teams };
  },
  profileOf: async () => ({ name: 'Someone', color: null }),
  teamPeople: async () => [],
}));
vi.mock('@liveworkspace/auth-client/api-tokens', async (original) => ({
  ...(await original<typeof import('@liveworkspace/auth-client/api-tokens')>()),
  resolveApiToken: async () => ({
    tokenId: 't1',
    ownerId: 'user_olive',
    readOnly: false,
    name: 'Claude',
    teams: [{ id: 'team_1', name: 'team_1', role: 'member' }],
    expiresAt: 0,
  }),
}));
vi.mock('../index-service', async (original) => {
  const actual = await original<typeof import('../index-service')>();
  type Caller = { kind: string; token?: string | null; personId?: string };
  const whoIs = (c: Caller) => (c.kind === 'delegate' ? c.personId! : `user_${c.token}`);
  const inSpace = (who: string, row: Row) =>
    row.teamId ? (world.teams[row.teamId]?.includes(who) ?? false) : row.ownerId === who;
  const reaches = (who: string, row: Row) =>
    inSpace(who, row) || world.links.has(`${who} ${row.id}`);
  const itemOf = (row: Row) => ({
    ...row,
    folderId: null,
    createdAt: 1,
    updatedAt: 2,
    sharedVia: null,
  });
  const clientFor = (_env: Env, caller: Caller) => {
    const who = whoIs(caller);
    const need = (id: string) => {
      const row = world.items.get(id);
      if (!row || !reaches(who, row)) throw new IndexError(404, 'not_found');
      return row;
    };
    return {
      createItem: async ({ id, title, teamId = null }: Row) => {
        const row = {
          id,
          title,
          teamId,
          ownerId: who,
          trashed: false,
          archived: false,
          summary: {},
        };
        world.items.set(id, row);
        return { item: itemOf(row), grant: { grant: `${who} ${id}` } };
      },
      getItem: async (id: string) => ({ item: itemOf(need(id)) }),
      updateItem: async (id: string, { title }: { title: string }) => {
        const row = need(id);
        row.title = title;
        await world.callApp(id, 'title', { title });
        return { item: itemOf(row) };
      },
      listItems: async ({ team }: { team: string }) => {
        if (team !== 'personal' && !world.teams[team]?.includes(who))
          throw new IndexError(403, 'not_team_member');
        return {
          items: [...world.items.values()]
            .filter((row) => !row.trashed && !row.archived && inSpace(who, row))
            .filter((row) => (team === 'personal' ? !row.teamId : row.teamId === team))
            .map(itemOf),
          nextCursor: null,
        };
      },
    };
  };
  return {
    ...actual,
    indexService: {
      ...actual.indexService,
      clientFor,
      appClient: () => ({
        pushSummary: async (id: string, summary: object) => {
          world.pushes++;
          if (world.down) throw new Error('index down');
          world.items.get(id)!.summary = summary;
        },
        pushEvents: async () => {},
      }),
      requestGrant: async (
        _env: Env,
        caller: Caller,
        id: string,
        access: { password?: string | null } | null,
      ) => {
        const row = world.items.get(id);
        if (!row || !reaches(whoIs(caller), row))
          return { ok: false, status: 404, error: 'not_found' };
        if (row.archived) return { ok: false, status: 409, error: 'archived' };
        const asks = !inSpace(whoIs(caller), row) && world.pass.password;
        if (asks && access?.password !== asks)
          return { ok: false, status: 401, error: 'password_required' };
        return { ok: true, grant: { grant: `${whoIs(caller)} ${id}` } };
      },
      verifyGrant: async (_env: Env, grant: string, id: string) => {
        const [who = '', item] = grant.split(' ');
        const row = world.items.get(id);
        if (item !== id || !row || !reaches(who, row)) return null;
        const link = world.links.get(grant);
        return {
          item: id,
          level: inSpace(who, row) ? 'edit' : world.pass.level,
          tab: link === 'TAB' ? 'tab1' : null,
          sub: who,
          team: row.teamId,
          owner: row.ownerId,
          exp: 9e9,
          iat: Math.floor(Date.now() / 1000),
          iatMs: Date.now(),
          ...(link ? { link } : {}),
          ...(row.trashed ? { trashed: true } : {}),
        };
      },
      forgetGrant: () => {},
    },
  };
});

import worker, { PersonRoom } from '../index';
import { LISTENERS_MOST } from './listeners';

const MCP = `lwt_${'x'.repeat(24)}FULL`;
const START = Date.parse('2026-12-03T09:00:00Z');

class Socket {
  heard: string[] = [];
  closed: number | null = null;
  readyState = 1;
  attachment: unknown = null;
  dead = false;
  accept() {}
  send(text: string) {
    if (this.dead) throw new Error('gone');
    this.heard.push(text);
  }
  close(code: number) {
    if (this.dead) throw new Error('gone');
    this.closed ??= code;
    this.readyState = 2;
  }
  serializeAttachment(value: unknown) {
    this.attachment = structuredClone(value);
  }
  deserializeAttachment() {
    return this.attachment;
  }
}

let env: Env;
let rooms: Map<
  string,
  { room: InstanceType<typeof PersonRoom>; sockets: Socket[]; settled: () => Promise<void> }
>;
let deferred: Promise<unknown>[];
const fetch_ = (path: string, init: RequestInit) =>
  worker.fetch(new Request(`https://api.test/api/${path}`, init), env, {
    waitUntil: (p: Promise<unknown>) => void deferred.push(p),
  } as never);

/** Everything set going, in the Worker and in every object, has finished. */
async function settle() {
  for (let n = 0; n < 6; n++) {
    await Promise.all(deferred.splice(0));
    for (const { settled } of rooms.values()) await settled();
  }
}
async function send(who: string, method: string, path: string, body?: unknown, headers = {}) {
  // Each request a moment after the last, as they are.
  vi.setSystemTime(Date.now() + 5);
  const res = await fetch_(path, {
    method,
    headers: { Authorization: `Bearer ${who}`, ...headers },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  await settle();
  const text = await res.text();
  return { status: res.status, body: (text ? JSON.parse(text) : null) as Record<string, string> };
}
const ticketFor = (who: string, to: { person: string } | { space: string }) =>
  'person' in to ? send(who, 'POST', `persons/${to.person}/live`) : send(who, 'POST', 'live', to);
const join = async (path: string) => {
  const res = await fetch_(path.replace(/^\//, ''), { headers: { Upgrade: 'websocket' } });
  return { status: res.status, socket: (res as unknown as { webSocket?: Socket }).webSocket };
};
/** A page open on `to`, with what it has heard since. */
async function listening(who: string, to: { person: string } | { space: string }) {
  const { status, body } = await ticketFor(who, to);
  expect(status).toBe(200);
  const { socket } = await join(body.path!);
  const said = socket!.heard.splice(0);
  return Object.assign(socket!, { said });
}
/** The index saying where someone stands. */
const stand = async (id: string, change: Partial<Row>, spaces?: string[]) => {
  vi.setSystemTime(Date.now() + 5);
  const row = Object.assign(world.items.get(id)!, change);
  await world.callApp(id, 'standing', {
    archived: row.archived,
    trashed: row.trashed,
    at: Date.now(),
    ...(spaces ? { spaces } : {}),
  });
  await settle();
};
const names = async (who: string) => {
  const { listItems } = (await import('../index-service')).indexService.clientFor(env, {
    kind: 'bearer',
    token: who,
    visitor: null,
  })!;
  return (await listItems({ app: 'livemanage', team: 'team_1' })).items.map((i) => i.title).sort();
};

beforeEach(async () => {
  vi.useFakeTimers({ now: START, toFake: ['Date'] });
  for (const level of ['info', 'warn', 'debug'] as const)
    vi.spyOn(console, level).mockImplementation(() => {});
  const Real = Response;
  vi.stubGlobal(
    'Response',
    class extends Real {
      constructor(body?: BodyInit | null, init?: ResponseInit & { webSocket?: unknown }) {
        // Node has no 101, nor a socket on an answer.
        super(body, init?.status === 101 ? { status: 200 } : init);
        if (init?.status !== 101) return;
        Object.defineProperty(this, 'status', { value: 101 });
        Object.defineProperty(this, 'webSocket', { value: init.webSocket });
      }
    },
  );
  // Both ends are one: what the object says is what the page hears.
  vi.stubGlobal(
    'WebSocketPair',
    class {
      0: Socket;
      1: Socket;
      constructor() {
        this[0] = this[1] = new Socket();
      }
    },
  );
  world.items.clear();
  world.links.clear();
  world.pass = { level: 'view', password: null };
  world.teams = { team_1: ['user_olive', 'user_tom'], team_2: ['user_olive', 'user_zed'] };
  world.down = false;
  rooms = new Map();
  deferred = [];
  env = {
    INDEX_KEY: 'index-key',
    PERSON_ROOM: {
      idFromName: (id: string) => id,
      get: (id: string) => {
        const held = rooms.get(id);
        if (held) return held.room;
        const { state } = roomState(id);
        const { sockets, settled } = holdRoomState(state);
        const room = new PersonRoom(state as never, env);
        rooms.set(id, { room, sockets: sockets as unknown as Socket[], settled });
        return room;
      },
    },
  } as unknown as Env;
  world.callApp = async (id, door, body) => {
    const res = await fetch_(`internal/items/${id}/${door}`, {
      method: 'POST',
      headers: { Authorization: 'Bearer index-key', 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    expect(res.status).toBe(200);
  };
  await send('olive', 'POST', 'persons', { id: 'p1', name: 'Priya Shah', teamId: 'team_1' });
  vi.setSystemTime(Date.now() + 60_000);
  world.pushes = 0;
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('a change made through the MCP', () => {
  it('a rename reaches an open sidebar once the list has it, and the open file', async () => {
    const list = await listening('tom', { space: 'team_1' });
    const file = await listening('tom', { person: 'p1' });
    await send(MCP, 'PATCH', 'persons/p1', { name: 'Priya Nair' });
    expect(list.heard).toEqual(['changed']);
    expect(await names('tom')).toEqual(['Priya Nair']);
    expect(file.heard).toEqual([expect.stringMatching(/^changed:\d+$/)]);
  });
  it('someone added reaches it once, with how they look', async () => {
    const list = await listening('tom', { space: 'team_1' });
    world.teams.team_1 = ['user_tom', 'user_olive'];
    await send('olive', 'POST', 'persons', {
      id: 'p2',
      name: 'Sam',
      teamId: 'team_1',
      details: { team: 'Storefront' },
    });
    expect(list.heard).toEqual(['changed']);
    expect(world.items.get('p2')!.summary).toMatchObject({ team: 'Storefront' });
  });
  it('a team or a colour goes to the index at once, and the sidebar hears when it is there', async () => {
    const list = await listening('tom', { space: 'team_1' });
    await send(MCP, 'PATCH', 'persons/p1', { details: { team: 'Storefront' } });
    expect(world.items.get('p1')!.summary).toMatchObject({ team: 'Storefront' });
    expect(list.heard).toEqual(['changed']);
  });
  it('a second soon after waits two seconds, not a minute', async () => {
    const list = await listening('tom', { space: 'team_1' });
    await send(MCP, 'PATCH', 'persons/p1', { details: { team: 'Storefront' } });
    await send(MCP, 'PATCH', 'persons/p1', { details: { team: 'Payments' } });
    expect(world.pushes).toBe(1);
    const { room } = rooms.get('p1')!;
    expect(room.flushAt! - Date.now()).toBeLessThanOrEqual(2_000);
    vi.setSystemTime(room.flushAt!);
    await room.alarm();
    await settle();
    expect(world.items.get('p1')!.summary).toMatchObject({ team: 'Payments' });
    expect(list.heard).toEqual(['changed', 'changed']);
  });
  it('a note tells the open file and no sidebar, and waits its minute for the index', async () => {
    const list = await listening('tom', { space: 'team_1' });
    const file = await listening('tom', { person: 'p1' });
    await send(MCP, 'POST', 'persons/p1/records', { record: CATCHUP });
    expect(file.heard).toHaveLength(1);
    expect(list.heard).toEqual([]);
    expect(world.pushes).toBe(0);
  });
  it('reading, and a change that is refused, tell nobody', async () => {
    const file = await listening('tom', { person: 'p1' });
    await send(MCP, 'GET', 'persons/p1');
    expect((await send(MCP, 'PATCH', 'persons/p1', { name: ' ' })).status).toBe(400);
    expect(file.heard).toEqual([]);
  });
});

describe('where someone is', () => {
  it.each([
    ['trashed', { trashed: true }, { trashed: false }],
    ['archived', { archived: true }, { archived: false }],
  ])('%s and brought back, each reaches the sidebar', async (_what, away, back) => {
    const list = await listening('tom', { space: 'team_1' });
    await stand('p1', away, ['team_1']);
    expect(await names('tom')).toEqual([]);
    await stand('p1', back, ['team_1']);
    expect(await names('tom')).toEqual(['Priya Shah']);
    expect(list.heard).toEqual(['changed', 'changed']);
  });
  it('moved, both spaces hear it, and a page open on them has to ask again', async () => {
    const left = await listening('tom', { space: 'team_1' });
    const into = await listening('zed', { space: 'team_2' });
    const file = await listening('tom', { person: 'p1' });
    await stand('p1', { teamId: 'team_2' }, ['team_1', 'team_2']);
    expect([left.heard, into.heard]).toEqual([['changed'], ['changed']]);
    expect(file.closed).toBe(4005);
    expect((await ticketFor('tom', { person: 'p1' })).status).toBe(404);
    expect((await ticketFor('zed', { person: 'p1' })).status).toBe(200);
  });
  it('an index that names no space is taken to mean the one they are in', async () => {
    const list = await listening('tom', { space: 'team_1' });
    await stand('p1', { trashed: true });
    expect(list.heard).toEqual(['changed']);
  });
  it('deleted for good, the sidebar hears it and the page stops listening', async () => {
    const list = await listening('tom', { space: 'team_1' });
    const file = await listening('tom', { person: 'p1' });
    await fetch_('internal/items/p1', {
      method: 'DELETE',
      headers: { Authorization: 'Bearer index-key' },
    });
    await settle();
    expect(list.heard).toEqual(['changed']);
    expect(file.closed).toBe(4005);
  });
  it('someone in My Work is told to that space alone', async () => {
    await send('olive', 'POST', 'persons', { id: 'p3', name: 'Ada' });
    const mine = await listening('olive', { space: 'personal' });
    const team = await listening('tom', { space: 'team_1' });
    const toms = await listening('tom', { space: 'personal' });
    await send('olive', 'PATCH', 'persons/p3', { name: 'Ada L' });
    expect([mine.heard, team.heard, toms.heard]).toEqual([['changed'], [], []]);
  });
});

describe('who may listen', () => {
  it('to a space, only whoever may list it', async () => {
    expect((await ticketFor('tom', { space: 'team_1' })).status).toBe(200);
    expect((await ticketFor('zed', { space: 'team_1' })).status).toBe(403);
    expect((await ticketFor('tom', { space: 'my_user_olive' })).status).toBe(403);
    expect((await send('tom', 'POST', 'live', {})).status).toBe(400);
    expect((await send('tom', 'POST', 'live', { space: 'team_1:x' })).status).toBe(400);
    expect((await send('tom', 'GET', 'live')).status).toBe(404);
  });
  it('to a person, only whoever may open them, whatever their role', async () => {
    for (const who of ['olive', 'tom'])
      expect([who, (await ticketFor(who, { person: 'p1' })).status]).toEqual([who, 200]);
    expect((await ticketFor('zed', { person: 'p1' })).status).toBe(404);
    world.links.set('user_zed p1', 'CODE');
    for (const level of ['edit', 'participate', 'view']) {
      world.pass.level = level;
      expect([level, (await ticketFor('zed', { person: 'p1' })).status]).toEqual([level, 200]);
    }
    // A pass to one person is no way into the list of who else is in the space.
    expect((await ticketFor('zed', { space: 'team_1' })).status).toBe(403);
    expect((await ticketFor('stranger', { person: 'p1' })).status).toBe(404);
    expect((await ticketFor('tom', { person: 'nobody' })).status).toBe(404);
    world.links.set('user_zed p1', 'TAB');
    expect((await ticketFor('zed', { person: 'p1' })).status).toBe(403);
  });
  it('by a pass with a password, only with the password', async () => {
    world.links.set('user_zed p1', 'CODE');
    world.pass.password = 'right';
    const ask = (password?: string) =>
      send('zed', 'POST', 'persons/p1/live', undefined, {
        'X-Share-Code': 'CODE',
        ...(password ? { 'X-Share-Password': password } : {}),
      });
    expect((await ask()).status).toBe(401);
    expect((await ask('wrong')).status).toBe(401);
    expect((await ask('right')).status).toBe(200);
  });
  it('no token, and nobody signed out', async () => {
    for (const to of [{ person: 'p1' }, { space: 'team_1' }]) {
      expect(await ticketFor(MCP, to)).toMatchObject({
        status: 403,
        body: { error: 'needs_a_person' },
      });
      expect((await ticketFor('', to)).status).toBe(401);
    }
  });
  it('to nobody in the Trash or the Archive', async () => {
    await stand('p1', { trashed: true });
    expect((await ticketFor('tom', { person: 'p1' })).status).toBe(410);
    await stand('p1', { trashed: false, archived: true });
    expect((await ticketFor('tom', { person: 'p1' })).status).toBe(409);
  });
  it('a pass that is revoked ends its own listening, and nobody else’s', async () => {
    world.links.set('user_zed p1', 'CODE');
    const guest = await listening('zed', { person: 'p1' });
    const mate = await listening('tom', { person: 'p1' });
    await world.callApp('p1', 'revoke', { codes: ['CODE'] });
    expect([guest.closed, mate.closed]).toEqual([4005, null]);
  });
  it('someone taken out of the space is told nothing ten minutes on, and can’t ask again', async () => {
    const tom = await listening('tom', { space: 'team_1' });
    world.teams.team_1 = ['user_olive'];
    vi.setSystemTime(Date.now() + 10 * 60_000);
    await send('olive', 'PATCH', 'persons/p1', { name: 'Priya Nair' });
    expect(tom.heard).toEqual([]);
    expect(tom.closed).toBe(4007);
    expect((await ticketFor('tom', { space: 'team_1' })).status).toBe(403);
  });
});

describe('a ticket', () => {
  const pathOf = async () => (await ticketFor('tom', { space: 'team_1' })).body.path!;
  it('opens what it was given for and nothing else', async () => {
    const path = await pathOf();
    expect((await join(path)).status).toBe(101);
    expect((await join(path.replace('team_1', 'team_2'))).status).toBe(404);
    expect((await join(path.replace('space%3Ateam_1', 'p1'))).status).toBe(404);
  });
  it('is good for a minute', async () => {
    const path = await pathOf();
    vi.setSystemTime(Date.now() + 61_000);
    expect((await join(path)).status).toBe(404);
  });
  it('can’t be written by anyone, sealed or not', async () => {
    const words = JSON.stringify({
      kind: 'livemanage-live',
      to: 'space:team_1',
      at: Date.now(),
      code: null,
    });
    const other = { INDEX_KEY: 'another-key' } as Env;
    const view = { pairing: null, cap: 'view' } as const;
    for (const forged of [
      '',
      words,
      'rt2~nonsense',
      await sealRoomTicket(other, words, view),
      // Sealed here, for something else.
      await sealRoomTicket(env, words, { pairing: 'a-tool', cap: 'view' }),
      await sealRoomTicket(env, 'not words of ours', view),
      await sealRoomTicket(env, words.replace('-live', ''), view),
    ])
      expect((await join(`live/space:team_1?t=${encodeURIComponent(forged)}`)).status).toBe(404);
  });
  it('is asked for over an upgrade, and a plain read of it finds nothing', async () => {
    const path = await pathOf();
    expect((await send('tom', 'GET', path.slice(1))).status).toBe(404);
  });
});

describe('the object a page listens on', () => {
  it('says something changed as it opens, with the save time where there is a file', async () => {
    expect((await listening('tom', { person: 'p1' })).said).toEqual([
      expect.stringMatching(/^changed:\d+$/),
    ]);
    expect((await listening('tom', { space: 'team_1' })).said).toEqual(['changed']);
  });
  it('says nothing but that, whatever was written', async () => {
    const list = await listening('tom', { space: 'team_1' });
    const file = await listening('tom', { person: 'p1' });
    await send(MCP, 'PATCH', 'persons/p1', { name: 'Secret Name', details: { team: 'Secret' } });
    await send(MCP, 'POST', 'persons/p1/records', { record: CATCHUP });
    for (const word of [...list.heard, ...file.heard]) expect(word).toMatch(/^changed(:\d+)?$/);
  });
  it('goes on past a page that has gone', async () => {
    const gone = await listening('olive', { space: 'team_1' });
    const here = await listening('tom', { space: 'team_1' });
    gone.dead = true;
    await send(MCP, 'PATCH', 'persons/p1', { name: 'New' });
    expect(here.heard).toEqual(['changed']);
  });
  it('turns a page away once it is full', async () => {
    await listening('tom', { space: 'team_1' });
    const { sockets } = rooms.get('space:team_1')!;
    const until = Date.now() + 60_000;
    while (sockets.length < LISTENERS_MOST)
      sockets.push(Object.assign(new Socket(), { attachment: { until, code: null } }));
    const { body } = await ticketFor('tom', { space: 'team_1' });
    expect((await join(body.path!)).socket!.closed).toBe(4008);
  });
  it('asks the Worker to have checked first', async () => {
    const room = env.PERSON_ROOM.get(env.PERSON_ROOM.idFromName('p1'));
    expect((await room.fetch(new Request('https://x.test/'))).status).toBe(404);
  });
  it('a file put back to a snapshot tells the page, and an index that is down tells no list until it isn’t', async () => {
    const taken = (await send('olive', 'POST', 'persons/p1/snapshots', { name: 'Before' })) as {
      body: { snapshot?: unknown };
    };
    const { id } = taken.body.snapshot as { id: string };
    const list = await listening('tom', { space: 'team_1' });
    world.down = true;
    await send('olive', 'PATCH', 'persons/p1', { details: { team: 'Storefront' } });
    expect(list.heard).toEqual([]);
    const file = await listening('tom', { person: 'p1' });
    await send('olive', 'POST', `persons/p1/snapshots/${id}/revert`, {});
    expect(file.heard).toHaveLength(1);
    world.down = false;
    await send('olive', 'PATCH', 'persons/p1', { details: { team: 'Payments' } });
    const { room } = rooms.get('p1')!;
    vi.setSystemTime(Date.now() + 60_000);
    await room.alarm();
    await settle();
    expect(list.heard).toEqual(['changed']);
  });
});
