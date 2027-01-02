// The whole Worker, from a request to the person's own object: every kind of caller against every route, with a stand-in
// for the platform's index and accounts.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { capStoredName } from '@liveworkspace/api-kit/stored-name';
import { IndexError } from '@liveworkspace/index-client';
import { holdRoomState } from '@liveworkspace/automations/testing/room-world';
import { newDetails, writeFile, type PersonFile } from '@livemanage/people';
import { CATCHUP, OWNER, PAT, roomState } from './person/testing';
import type { Env } from './types';

type Row = {
  id: string;
  ownerId: string;
  teamId: string | null;
  title: string;
  trashedAt: number | null;
};
const world = vi.hoisted(() => ({
  items: new Map<string, Row>(),
  // `<person> <item>` to a level: what the index would answer.
  levels: new Map<string, string>(),
  /** Gone from the index, while a grant made before still counts. */
  deleted: new Map<string, Row>(),
  /** Who is in the owner's own space. */
  inOwn: ['user_owner'],
  /** Every name the index was told. */
  titles: [] as string[],
}));
const PEOPLE: Record<
  string,
  { userId: string; teams: { id: string; name: string; role: string }[] }
> = {
  owner: { userId: 'user_owner', teams: [{ id: 'team_1', name: 'Team', role: 'member' }] },
  pat: { userId: 'user_pat', teams: [] },
};

vi.mock('./accounts', async (original) => ({
  ...(await original<typeof import('./accounts')>()),
  getPersonIdentity: async (_env: Env, request: Request) => {
    const who = PEOPLE[(request.headers.get('Authorization') ?? '').replace('Bearer ', '')];
    return who ? { kind: 'account', email: null, ...who } : null;
  },
  namesOf: async (_env: Env, ids: readonly string[]) =>
    new Map(ids.map((id) => [id, { name: id === 'user_owner' ? 'Olive Owner' : 'Pat' }])),
  profileOf: async (_env: Env, id: string) => ({
    name: id === 'user_owner' ? 'Olive Owner' : 'Pat',
    color: null,
  }),
  canOpen: async () => false,
  teamPeople: async () =>
    world.inOwn.map((userId) => ({
      id: userId,
      userId,
      name: userId,
      email: null,
      status: 'joined',
    })),
}));
vi.mock('@liveworkspace/auth-client/api-tokens', async (original) => ({
  ...(await original<typeof import('@liveworkspace/auth-client/api-tokens')>()),
  resolveApiToken: async (_env: Env, secret: string) => ({
    tokenId: 't1',
    ownerId: 'user_owner',
    readOnly: secret.includes('READ'),
    name: 'Claude',
    teams: [],
    expiresAt: 0,
  }),
}));
vi.mock('./index-service', async (original) => {
  const actual = await original<typeof import('./index-service')>();
  const whoIs = (caller: { kind: string; token?: string | null; personId?: string }) =>
    caller.kind === 'delegate' ? caller.personId! : (PEOPLE[caller.token ?? '']?.userId ?? '');
  const levelOf = (who: string, id: string) => {
    const item = world.items.get(id) ?? world.deleted.get(id);
    if (!item) return null;
    return item.ownerId === who ? 'edit' : (world.levels.get(`${who} ${id}`) ?? null);
  };
  const itemOf = (row: Row) => ({
    ...row,
    folderId: null,
    createdAt: 1,
    updatedAt: 2,
    summary: { records: 1 },
    archivedAt: null,
    sharedVia: null,
  });
  const claims = (who: string, id: string) => {
    const [level, tab] = (levelOf(who, id) ?? '').split(' ');
    const row = (world.items.get(id) ?? world.deleted.get(id))!;
    return {
      item: id,
      level,
      tab: tab ?? null,
      sub: who,
      team: row.teamId,
      owner: row.ownerId,
      exp: 9e9,
      iat: 1,
      ...(row.trashedAt === null ? {} : { trashed: true }),
    };
  };
  const clientFor = (_env: Env, caller: Parameters<typeof whoIs>[0]) => {
    const who = whoIs(caller);
    const need = (id: string) => {
      if (!world.items.has(id) || !levelOf(who, id)) throw new IndexError(404, 'not_found');
      return world.items.get(id)!;
    };
    return {
      createItem: async ({
        id,
        title,
        teamId = null,
      }: {
        id: string;
        title: string;
        teamId?: string | null;
      }) => {
        if (world.items.has(id)) throw new IndexError(409, 'item_exists');
        const row = { id, title, teamId, ownerId: who, trashedAt: null };
        world.items.set(id, row);
        return { item: itemOf(row), grant: { grant: `${who} ${id}` } };
      },
      getItem: async (id: string) => {
        const row = need(id);
        return { item: { ...itemOf(row), sharedVia: row.ownerId === who ? null : 'link' } };
      },
      copyItem: async (id: string) => ({ item: itemOf(need(id)) }),
      listShareLinks: async () => {
        throw new IndexError(503, 'storage_unavailable');
      },
      updateItem: async (id: string, change: { title?: string; teamId?: string | null }) => {
        if (change.title !== undefined) world.titles.push(change.title);
        return { item: itemOf(Object.assign(need(id), change)) };
      },
      deleteItem: async (id: string) => void world.items.delete(need(id).id),
      archiveItem: async (id: string) => ({ item: itemOf(need(id)) }),
      listItems: async () => ({
        items: [...world.items.values()].filter((row) => levelOf(who, row.id)).map(itemOf),
        nextCursor: null,
      }),
      listShared: async () => ({
        shared: [...world.items.values()]
          .filter((row) => row.ownerId !== who && levelOf(who, row.id))
          .map((row) => ({
            item: { ...itemOf(row), folderId: 'folder_of_theirs' },
            code: 'CODE',
            level: levelOf(who, row.id),
            tabId: null,
            lastSeenAt: 1,
          })),
        nextCursor: null,
      }),
      listFolders: async () => ({ folders: [], nextCursor: null }),
      listTrash: async () => ({ items: [], nextCursor: null }),
      createShareLink: async (id: string, link: object) => ({
        link: { itemId: need(id).id, ...link },
      }),
    };
  };
  return {
    ...actual,
    indexService: {
      ...actual.indexService,
      clientFor,
      requestGrant: async (_env: Env, caller: Parameters<typeof whoIs>[0], id: string) => {
        const who = whoIs(caller);
        return levelOf(who, id)
          ? { ok: true, grant: { grant: `${who} ${id}` } }
          : { ok: false, status: 404, error: 'not_found' };
      },
      verifyGrant: async (_env: Env, grant: string, id: string) => {
        const [who = '', item] = grant.split(' ');
        return item === id && levelOf(who, id) ? claims(who, id) : null;
      },
      forgetGrant: () => {},
    },
  };
});

import worker, { PersonRoom } from './index';

const TOKEN = `lwt_${'x'.repeat(24)}`;
/** What a reply holds, as these tests read it. */
type Reply = {
  id: string;
  addedBy: { name: string; agent: string | null };
  record: { parts: { shared: boolean }[] };
  persons: { name: string }[];
  actions: { action: { text: string } }[];
  error?: string;
  paths: Record<string, unknown>;
};
type Sent = { status: number; body: Reply; headers: Headers };
let send: (
  who: string | null,
  method: string,
  path: string,
  body?: unknown,
  headers?: Record<string, string>,
) => Promise<Sent>;
let env: Env;

beforeEach(async () => {
  vi.restoreAllMocks();
  for (const level of ['info', 'warn', 'debug', 'error'] as const)
    vi.spyOn(console, level).mockImplementation(() => {});
  world.items.clear();
  world.levels.clear();
  world.deleted.clear();
  world.inOwn = [OWNER];
  world.titles = [];
  const rooms = new Map<string, unknown>();
  env = {
    INDEX_KEY: 'index-key',
    DRIVE_KEY: 'drive-key',
    PERSON_ROOM: {
      idFromName: (id: string) => id,
      get: (id: string) => {
        if (!rooms.has(id)) {
          const { state } = roomState(id);
          holdRoomState(state);
          rooms.set(id, new PersonRoom(state as never, env));
        }
        return rooms.get(id);
      },
    },
  } as unknown as Env;
  send = async (who, method, path, body, headers = {}) => {
    const response = await worker.fetch(
      new Request(`https://api.test/api/${path}`, {
        method,
        headers: { ...(who ? { Authorization: `Bearer ${who}` } : {}), ...headers },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      }),
      env,
      { waitUntil: () => {} } as never,
    );
    const text = await response.text();
    return {
      status: response.status,
      headers: response.headers,
      body: (text ? JSON.parse(text) : null) as Reply,
    };
  };
  await send('owner', 'POST', 'persons', { id: 'p1', name: 'Priya Shah', teamId: 'team_1' });
  await send('owner', 'POST', 'persons/p1/records', { id: 'r1', record: CATCHUP });
});

describe('adding a person', () => {
  it('starts their file, private to whoever added them', async () => {
    const made = await send('owner', 'POST', 'persons', {
      name: 'Sam Lee',
      details: { email: 'sam@example.com' },
    });
    expect(made.status).toBe(201);
    expect(made.body).toMatchObject({
      name: 'Sam Lee',
      level: 'owner',
      ownerId: OWNER,
      details: { email: 'sam@example.com' },
    });
    expect((await send('pat', 'GET', `persons/${made.body.id}`)).status).toBe(404);
  });
  it('starts them on a rating scale of their own', async () => {
    const details = { scale: ['Learning', 'Doing', 'Leading'] };
    const made = await send('owner', 'POST', 'persons', { name: 'Sam Lee', details });
    expect(made).toMatchObject({ status: 201, body: { details } });
  });
  it('refuses no name, a wrong detail, an id that is taken and no account', async () => {
    expect((await send('owner', 'POST', 'persons', { name: ' ' })).status).toBe(400);
    expect(
      (await send('owner', 'POST', 'persons', { name: 'A', details: { email: 'no' } })).status,
    ).toBe(400);
    expect((await send('pat', 'POST', 'persons', { id: 'p1', name: 'Mine' })).status).toBe(409);
    expect((await send(null, 'POST', 'persons', { name: 'A' })).status).toBe(401);
  });
});

it('tells the index a name only when one is sent, no longer than it keeps', async () => {
  await send('owner', 'PATCH', 'persons/p1', { details: { title: 'Designer' } });
  expect(world.titles).toEqual([]);
  const long = 'a'.repeat(200);
  await send('owner', 'PATCH', 'persons/p1', { name: long });
  expect(world.titles).toEqual([capStoredName(long, null, 'person')]);
  expect(world.titles[0]!.length).toBeLessThan(200);
});

describe('adding a person from their file', () => {
  const file = (over: object = {}) =>
    writeFile({
      name: 'Priya Shah',
      details: { ...newDetails(), title: 'Designer' },
      records: [{ id: 'r9', addedAt: 1, addedBy: { name: 'Olive', agent: null }, record: CATCHUP }],
      reviews: [],
      reminders: [],
      files: [],
      ...over,
    } as unknown as Parameters<typeof writeFile>[0]);

  it('brings back everything in it, under the name asked for or its own', async () => {
    const made = await send('owner', 'POST', 'persons', { id: 'p9', file: file() });
    expect(made.status).toBe(201);
    expect(made.body).toMatchObject({
      name: 'Priya Shah',
      level: 'owner',
      details: { title: 'Designer' },
      records: [{ id: 'r9' }],
    });
    const named = await send('owner', 'POST', 'persons', { name: 'Priya S', file: file() });
    expect(named.body).toMatchObject({ name: 'Priya S', details: { title: 'Designer' } });
  });
  it('refuses what is not a person’s file, and leaves nothing behind', async () => {
    const before = world.items.size;
    expect((await send('owner', 'POST', 'persons', { file: '{"type":"other"}' })).status).toBe(400);
    expect((await send('owner', 'POST', 'persons', { file: 7 })).status).toBe(400);
    expect(world.items.size).toBe(before);
  });
  it('takes a long one, which no other write may be', async () => {
    const long = 'a'.repeat(2_100_000);
    expect((await send('owner', 'POST', 'persons', { file: long })).status).toBe(400);
    expect((await send('owner', 'PATCH', 'persons/p1', { name: long })).status).toBe(413);
  });
});

describe('who may do what', () => {
  // Each route with the answer for an owner's stand-in at every level. 0 is any 2xx.
  const ROUTES: [method: string, path: string, body: unknown, allowed: Record<string, boolean>][] =
    [
      ['GET', 'persons/p1', undefined, { edit: true, participate: true, view: true }],
      ['PATCH', 'persons/p1', { name: 'New' }, { edit: true, participate: false, view: false }],
      [
        'POST',
        'persons/p1/records',
        { record: { kind: 'comment', date: '2026-12-01', text: 'Hi' } },
        { edit: true, participate: true, view: false },
      ],
      [
        'POST',
        'persons/p1/records',
        { record: CATCHUP },
        { edit: true, participate: false, view: false },
      ],
      [
        'PUT',
        'persons/p1/records/r1/actions/a1',
        { doneOn: '2026-12-04' },
        { edit: true, participate: true, view: false },
      ],
      [
        'PUT',
        'persons/p1/records/r1/actions/a2',
        { doneOn: '2026-12-04' },
        { edit: true, participate: false, view: false },
      ],
      ['GET', 'persons/p1/summary/r1', undefined, { edit: true, participate: false, view: false }],
      [
        'POST',
        'persons/p1/reviews',
        { content: { start: '2026-01-01', end: '2026-06-30' } },
        { edit: true, participate: false, view: false },
      ],
      [
        'POST',
        'persons/p1/reminders',
        { text: 'Ask' },
        { edit: true, participate: false, view: false },
      ],
      [
        'POST',
        'persons/p1/files',
        { app: 'liveplanner', itemId: 'x' },
        { edit: true, participate: false, view: false },
      ],
      [
        'POST',
        'persons/p1/snapshots',
        { name: 'V' },
        { edit: true, participate: false, view: false },
      ],
      [
        'DELETE',
        'persons/p1/records/r1',
        { version: 1 },
        { edit: true, participate: false, view: false },
      ],
    ];
  it.each(['edit', 'participate', 'view'])('someone who may %s', async (level) => {
    world.levels.set(`${PAT} p1`, level);
    for (const [method, path, body, allowed] of ROUTES) {
      const { status } = await send('pat', method, path, body);
      expect([method, path, status < 300]).toEqual([method, path, allowed[level]]);
      if (!allowed[level]) expect(status).toBeGreaterThanOrEqual(403);
    }
  });
  it('an outsider, nobody signed in, and a link to one tab all find nothing, and are told the same as for no such person', async () => {
    for (const [method, path, body] of ROUTES) {
      expect((await send('pat', method, path, body)).status).toBe(404);
      expect((await send(null, method, path, body)).status).toBe(401);
    }
    const gone = await send('pat', 'GET', 'persons/nobody');
    expect(await send('pat', 'GET', 'persons/p1')).toMatchObject({
      status: gone.status,
      body: gone.body,
    });
    world.levels.set(`${PAT} p1`, 'view tab1');
    expect((await send('pat', 'GET', 'persons/p1')).status).toBeGreaterThanOrEqual(403);
  });
  it('lists who others shared with the caller: a name, a role, an owner, and nothing of where they are or what is inside', async () => {
    await send('owner', 'POST', 'persons', { id: 'p2', name: 'Sam Okafor' });
    world.levels.set(`${PAT} p1`, 'view').set(`${PAT} p2`, 'participate');
    const { body } = await send('pat', 'GET', 'persons?shared=1');
    // Every field there is (docs/specs/013-workspace/privacy.md): one more is a new way out of someone's file.
    const row = {
      ownerId: '',
      folderId: null,
      teamId: null,
      createdAt: 1,
      savedAt: 2,
      records: 1,
    };
    expect(body.persons).toEqual([
      // In a team's space: that they are in one is not said, nor is an owner named.
      { ...row, id: 'p1', name: 'Priya Shah', role: 'view' },
      { ...row, id: 'p2', name: 'Sam Okafor', role: 'participate', ownerName: 'Olive Owner' },
    ]);
    expect((await send('owner', 'GET', 'persons?shared=1')).body.persons).toEqual([]);
    expect((await send('pat', 'GET', 'persons?shared=1&archived=1')).status).toBe(400);
  });

  it('someone in the Trash is opened, changed and listed by nobody, their owner included', async () => {
    world.items.get('p1')!.trashedAt = 5;
    for (const [method, path, body] of ROUTES.filter(([, path]) => !/copy|share/.test(path))) {
      if (method === 'DELETE' && path === 'persons/p1') continue;
      const answer = await send('owner', method, path, body);
      expect([method, path, answer.status, answer.body.error]).toEqual([
        method,
        path,
        410,
        'person_trashed',
      ]);
    }
    expect((await send('owner', 'GET', 'actions')).body.actions).toEqual([]);
  });
  it('a grant signed for the owner opens nothing for someone else who sends it', async () => {
    const sent = { 'X-Index-Grant': `${OWNER} p1` };
    expect((await send('pat', 'GET', 'persons/p1', undefined, sent)).status).toBe(404);
    expect((await send('owner', 'GET', 'persons/p1', undefined, sent)).status).toBe(200);
  });
});

describe('lists', () => {
  it('says nothing from inside a file, and leaves out whoever the caller can’t open', async () => {
    const { body } = await send('owner', 'GET', 'persons');
    expect(body.persons.map((p) => p.name)).toEqual(['Priya Shah']);
    expect(JSON.stringify(body)).not.toMatch(/Thinking|tough|Move the launch/);
    expect((await send('pat', 'GET', 'persons')).body.persons).toEqual([]);
  });
  it('gathers everyone’s actions, by person and by status', async () => {
    await send('owner', 'PUT', 'persons/p1/records/r1/actions/a2', { doneOn: '2026-12-04' });
    const texts = async (query: string, who = 'owner') =>
      (await send(who, 'GET', `actions${query}`)).body.actions.map((row) => row.action.text);
    expect(await texts('')).toEqual(['Move the launch']);
    expect(await texts('?status=done')).toEqual(['Book leave']);
    expect(await texts('?status=all&person=p1')).toHaveLength(2);
    expect(await texts('?person=other')).toEqual([]);
    expect(await texts('', 'pat')).toEqual([]);
    expect((await send('owner', 'GET', 'actions?status=odd')).status).toBe(400);
    expect((await send(null, 'GET', 'actions')).status).toBe(401);
  });
});

describe('a token', () => {
  it('acts as its owner, is named on what it adds, and can’t mark a part to share', async () => {
    const record = { ...CATCHUP, parts: [{ id: 'n', heading: 'H', text: 'T', shared: true }] };
    const asked = await send(`${TOKEN}FULL`, 'POST', 'persons/p1/records', { record });
    expect(asked.body.record.parts[0]?.shared).toBe(false);
    const made = await send(`${TOKEN}FULL`, 'POST', 'persons/p1/records', {
      record: { kind: 'comment', date: '2026-12-01', text: 'From Claude' },
    });
    expect(made.body.addedBy).toMatchObject({
      name: 'Olive Owner',
      agent: expect.stringContaining('Claude'),
    });
  });
  it('can’t share a person, bring in parts marked to share, or set up the summary email', async () => {
    const token = `${TOKEN}FULL`;
    expect(await send(token, 'POST', 'persons/p1/share', { role: 'view' })).toMatchObject({
      status: 403,
      body: { error: 'needs_a_person' },
    });
    const mine = await send('owner', 'GET', 'persons/p1');
    const file = writeFile({ ...(mine.body as unknown as PersonFile) });
    const made = await send(token, 'POST', 'persons', { id: 'p2', file });
    expect(made.status).toBe(201);
    expect(JSON.stringify(made.body)).not.toContain('"shared":true');
    const rule = await send(token, 'POST', 'persons/p1/automations', {
      name: 'R',
      on: true,
      timeZone: 'UTC',
      conditions: [],
      trigger: { kind: 'catchup_finished' },
      steps: [{ kind: 'email_summary' }],
    });
    expect(rule).toMatchObject({ status: 403, body: { error: 'automation_needs_a_person' } });
    // Nor write a private note into an email of its own to anyone but whoever keeps the file.
    const mail = (to: object) => ({
      name: 'M',
      on: true,
      timeZone: 'UTC',
      conditions: [],
      trigger: { kind: 'manual' },
      steps: [{ kind: 'email', to, subject: 's', body: 'b' }],
    });
    const out = mail({ addresses: ['someone@example.com'] });
    expect(await send(token, 'POST', 'persons/p1/automations', out)).toMatchObject({
      status: 403,
      body: { error: 'automation_needs_a_person' },
    });
    const home = await send(token, 'POST', 'persons/p1/automations', mail({ owner: true }));
    expect(home.status).toBe(201);
  });
  it('puts a person in the Archive and brings them back, but never into a team', async () => {
    const door = (who: string, to: string, body = {}) =>
      send(who, 'POST', `persons/p1/${to}`, body);
    const token = `${TOKEN}FULL`;
    expect((await door(token, 'archive')).body).toMatchObject({ person: { id: 'p1' } });
    expect((await door(token, 'unarchive')).status).toBe(200);
    for (const place of [{ teamId: 'team_1' }, { folderId: 'f1' }])
      expect((await door(token, 'unarchive', place)).status).toBe(403);
    expect((await door('owner', 'unarchive', { teamId: 'team_1' })).status).toBe(200);
    expect((await door('pat', 'archive')).status).toBeGreaterThanOrEqual(403);
    expect(
      await send(token, 'POST', 'persons', { id: 'p3', name: 'Nia', teamId: 'team_1' }),
    ).toMatchObject({ status: 403, body: { error: 'needs_a_person' } });
  });
  it('can’t put someone in the caller’s own space once others are in it', async () => {
    const token = `${TOKEN}FULL`;
    const refused = { status: 403, body: { error: 'needs_a_person' } };
    const add = (who: string, id: string) => send(who, 'POST', 'persons', { id, name: 'Nia' });
    world.inOwn = [OWNER, PAT];
    expect(await add(token, 'n1')).toMatchObject(refused);
    expect(world.items.has('n1')).toBe(false);
    expect((await add('owner', 'n2')).status).toBe(201);
    // Out of a team's Archive into it, but not back where they were.
    const back = (id: string, body: object) => send(token, 'POST', `persons/${id}/unarchive`, body);
    expect(await back('p1', { teamId: 'personal' })).toMatchObject(refused);
    expect((await back('p1', { teamId: null })).status).toBe(200);
    expect((await back('n2', { teamId: 'personal' })).status).toBe(200);
    // A copy of someone reached by a link lands there as well.
    world.items.set('theirs', {
      id: 'theirs',
      ownerId: PAT,
      teamId: null,
      title: 'Theirs',
      trashedAt: null,
    });
    world.levels.set(`${OWNER} theirs`, 'view');
    expect(await send(token, 'POST', 'persons/theirs/copy', {})).toMatchObject(refused);
    expect((await send(token, 'POST', 'persons/n2/copy', {})).status).toBe(201);
    // Out of that space by now: a new one is made for them, with nobody else in it.
    world.inOwn = [PAT, 'user_cat'];
    expect((await add(token, 'n3')).status).toBe(201);
  });
  it('moves nobody when what the move would do can’t be told', async () => {
    const moved = await send(`${TOKEN}FULL`, 'POST', 'persons/p1/move', { teamId: 'personal' });
    expect(moved.status).toBeGreaterThanOrEqual(400);
    expect(world.items.get('p1')!.teamId).toBe('team_1');
  });
  it('can’t send a new person’s actions to a board, and a file it brings in names none', async () => {
    const token = `${TOKEN}FULL`;
    const actionsTo = { planId: 'plan1', board: 'b', column: 'c' };
    const made = (who: string, body: object) => send(who, 'POST', 'persons', body);
    expect(await made(token, { name: 'Nia', details: { actionsTo } })).toMatchObject({
      status: 403,
      body: { error: 'needs_a_person' },
    });
    const file = writeFile({
      name: 'Nia',
      details: { ...newDetails(), actionsTo },
      records: [],
      reviews: [],
      reminders: [],
      files: [],
    });
    expect((await made(token, { file })).body).toMatchObject({ details: { actionsTo: null } });
    expect((await made('owner', { file })).body).toMatchObject({ details: { actionsTo } });
  });
  it('that only reads can’t write', async () => {
    expect((await send(`${TOKEN}READ`, 'GET', 'persons/p1')).status).toBe(200);
    expect((await send(`${TOKEN}READ`, 'POST', 'persons/p1/reminders', { text: 'x' })).status).toBe(
      403,
    );
  });
  it('is never told a team’s addresses', async () => {
    expect((await send('owner', 'GET', 'teams/team_1/members')).status).toBe(200);
    expect((await send(`${TOKEN}FULL`, 'GET', 'teams/team_1/members')).status).toBe(404);
    expect((await send('pat', 'GET', 'teams/team_1/members')).status).toBe(404);
  });
});

describe('the platform’s doors', () => {
  const door = (method: string, path: string, key: string, body?: unknown) =>
    send(null, method, `internal/${path}`, body, { Authorization: `Bearer ${key}` });
  it('open to their own key alone', async () => {
    expect(
      (await door('GET', 'items/p1/export?format=file', 'wrong')).status,
    ).toBeGreaterThanOrEqual(401);
    const file = await door('GET', 'items/p1/export?format=file', 'drive-key');
    expect(file.status).toBe(200);
    expect(file.body).toMatchObject({ type: 'livemanage.person', name: 'Priya Shah' });
  });
  it('never draw a person, nor give their text to search or a knowledgebase', async () => {
    expect(
      (await door('GET', 'items/p1/export?format=svg', 'index-key')).status,
    ).toBeGreaterThanOrEqual(400);
    for (const key of ['index-key', 'drive-key'])
      for (const path of ['items/p1/knowledge-text', 'items/p1/text'])
        expect((await door('GET', path, key)).status).toBeGreaterThanOrEqual(400);
  });
  it('never start an empty file for someone deleted, while a pass from before still counts', async () => {
    const row = world.items.get('p1')!;
    await door('DELETE', 'items/p1', 'index-key');
    world.items.delete('p1');
    world.deleted.set('p1', row);
    expect((await send('owner', 'GET', 'persons/p1')).status).toBe(404);
    const late = { record: { kind: 'comment', date: '2026-10-05', text: 'Too late' } };
    expect((await send('owner', 'POST', 'persons/p1/records', late)).status).toBe(404);
    expect((await door('GET', 'items/p1/export?format=file', 'drive-key')).status).toBe(404);
  });
  it('bring a person in from a file without the picture it names', async () => {
    const file = writeFile({
      name: 'Nia',
      details: { ...newDetails(), title: 'Designer', photo: 'someone-elses' },
      records: [],
      reviews: [],
      reminders: [],
      files: [],
    });
    const body = { owner: OWNER, name: 'Nia', folderId: null, file };
    const { body: made } = await door('POST', 'items/import', 'drive-key', body);
    expect((await send('owner', 'GET', `persons/${made.id}`)).body).toMatchObject({
      details: { title: 'Designer', photo: null },
    });
  });
  it('drop everything a purged person had', async () => {
    expect((await door('DELETE', 'items/p1', 'index-key')).status).toBeLessThan(300);
    expect((await door('GET', 'items/p1/export?format=file', 'drive-key')).status).toBe(404);
  });
});

it('tells the media service daily that every photo in use has been sent', async () => {
  const sent: unknown[] = [];
  const MEDIA = {
    fetch: async (input: RequestInfo | URL, init?: RequestInit) => {
      const request = new Request(input, init);
      sent.push([new URL(request.url).pathname, await request.json()]);
      return Response.json({ ok: true });
    },
  };
  const waiting: Promise<unknown>[] = [];
  await worker.scheduled(
    {} as never,
    { ...env, MEDIA_KEY: 'media-key', MEDIA } as never,
    { waitUntil: (work: Promise<unknown>) => void waiting.push(work) } as never,
  );
  await Promise.all(waiting);
  expect(sent).toEqual([[expect.stringMatching(/refs$/), { documents: [], complete: true }]]);
});

it('says who it is and what it offers without an account, and nothing else', async () => {
  expect((await send(null, 'GET', 'capabilities')).body).toMatchObject({ personFormat: 1 });
  const { body } = await send(null, 'GET', 'openapi.json');
  expect(Object.keys(body.paths).length).toBeGreaterThan(10);
  for (const path of ['nothing', 'constructor', 'toString'])
    expect((await send(null, 'GET', path)).status).toBe(404);
});
