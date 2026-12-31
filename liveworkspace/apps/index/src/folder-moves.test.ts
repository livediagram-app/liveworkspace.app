// A folder moved to another space (folder-moves.ts; one-explorer-contracts.md "Moving a folder to another space"): every
// file in it ends as a file moved on its own does, for every kind of person in both spaces; the plan shown before it;
// nothing half moved when a move fails, races another or a file arrives; a very large folder; and Undo.
import type { Folder, FolderMoved, FolderMovePlan } from '@liveworkspace/index-client';
import {
  FOLDER_MOVE_FILES_MAX,
  FOLDER_MOVE_FOLDERS_MAX,
  FOLDER_MOVE_UNDO_MS,
} from '@liveworkspace/index-client';
import { describe, expect, it, vi } from 'vitest';
import type { Env } from './env';
import { body, call, h, makeItem, person, settle, useHarness, type AppCall } from './test-support';

useHarness();

type Row = Record<string, unknown>;
const run = (sql: string, ...args: (string | number | null)[]) =>
  h.db.sql.prepare(sql).run(...args);
const rows = (sql: string, ...args: (string | number | null)[]) =>
  h.db.sql.prepare(sql).all(...args) as Row[];
const itemRow = (id: string) =>
  rows('SELECT owner_id, team_id, scope, folder_id, updated_at FROM items WHERE id = ?', id)[0]!;
const folderRow = (id: string) =>
  rows('SELECT name, parent_id, owner_id, team_id, scope FROM folders WHERE id = ?', id)[0]!;

// Two teams, as accounts says now: Ada runs both, Bob and Cam are in Design, Bob and Dan in Sales. `gone` was in Design.
const DESIGN = ['ada', 'bob', 'cam'];
const SALES = ['ada', 'bob', 'dan'];
const publishingOff = new Set<string>();
let spaces: Record<string, string[]>;
function accounts(options: { down?: boolean } = {}) {
  spaces = { design: [...DESIGN], sales: [...SALES] };
  h.appAnswer = (c: AppCall) => {
    if (!c.url.includes('/api/account/index/')) return new Response(null, { status: 200 });
    if (options.down) return new Response(null, { status: 503 });
    const asked = c.body as { userId: string; teamId: string; ids: string[]; teamIds: string[] };
    if (c.url.endsWith('/teams'))
      return Response.json({
        teams: Object.entries(spaces)
          .filter(([, m]) => m.includes(asked.userId))
          .map(([id]) => ({ id, name: id, role: asked.userId === 'ada' ? 'admin' : 'member' })),
      });
    if (c.url.endsWith('/space-members')) {
      const members = spaces[asked.teamId];
      return members?.includes(asked.userId)
        ? Response.json({
            admin: false,
            teams: [{ id: asked.teamId, name: asked.teamId, members }],
          })
        : Response.json({ error: 'not_found' }, { status: 404 });
    }
    if (c.url.endsWith('/community-spaces'))
      return Response.json({
        spaces: asked.teamIds.map((id) => ({ id, name: id, off: publishingOff.has(id) })),
      });
    if (c.url.endsWith('/people'))
      return Response.json({ people: asked.ids.map((id) => ({ id, name: id.toUpperCase() })) });
    return new Response(null, { status: 404 });
  };
}

const both = (role: 'admin' | 'member' = 'member') => ({
  teams: [
    { id: 'design', role },
    { id: 'sales', role },
  ],
});
async function people() {
  return {
    ada: await person('ada', both('admin')),
    bob: await person('bob', both()),
    cam: await person('cam', { teams: [{ id: 'design' }] }),
    dan: await person('dan', { teams: [{ id: 'sales' }] }),
    // Removed from both, with nothing in the token.
    gone: await person('gone'),
    guest: await person('guest_1', { guest: true }),
  };
}

async function makeFolder(auth: string, input: Row): Promise<string> {
  const res = await call('/folders', { method: 'POST', auth, body: input });
  if (res.status !== 201) throw new Error(`folder: ${res.status}`);
  return (await body<{ folder: Folder }>(res)).folder.id;
}
const share = async (auth: string, itemId: string, input: Row = {}) =>
  (
    await body<{ link: { code: string } }>(
      await call(`/items/${itemId}/share`, {
        method: 'POST',
        auth,
        body: { level: 'view', ...input },
      }),
    )
  ).link.code;
const move = (auth: string, id: string, input: Row, env?: Env) =>
  call(`/folders/${id}`, { method: 'PATCH', auth, body: input, env });
type Moved = { folder: Folder; moved: FolderMoved };
const planOf = (auth: string, id: string, team: string) =>
  call(`/folders/${id}/move?team=${team}`, { auth });
const plan = async (auth: string, id: string, team: string) => {
  const res = await planOf(auth, id, team);
  expect(res.status).toBe(200);
  return (await body<{ plan: FolderMovePlan }>(res)).plan;
};

/** A folder with a subfolder, a file in each, and one in the Trash. */
async function tree(auth: string, teamId: string | null) {
  const root = await makeFolder(auth, { name: 'Launch', teamId });
  const sub = await makeFolder(auth, { name: 'Drafts', teamId, parentId: root });
  const top = (await makeItem(auth, { title: 'Plan', teamId, folderId: root })).id;
  const deep = (await makeItem(auth, { title: 'Notes', teamId, folderId: sub, app: 'livediagram' }))
    .id;
  const trashed = (await makeItem(auth, { title: 'Old', teamId, folderId: sub })).id;
  await call(`/items/${trashed}`, { method: 'DELETE', auth });
  return { root, sub, top, deep, trashed };
}

// The database with `other` landing just before the move's batch, `times` times; or failing part way through it.
function atMove(other: () => unknown, options: { times?: number; breakAfter?: number } = {}): Env {
  let left = options.times ?? 1;
  const sqlOf = new WeakMap<object, string>();
  const real = h.db.env.INDEX_DB;
  const db = new Proxy(real, {
    get(target, key) {
      if (key === 'prepare')
        return (sql: string) => {
          const made = target.prepare(sql);
          const bind = made.bind.bind(made);
          made.bind = (...args: unknown[]) => {
            const bound = bind(...args);
            sqlOf.set(bound, sql);
            return bound;
          };
          return made;
        };
      if (key === 'batch')
        return async (statements: D1PreparedStatement[]) => {
          if (left > 0 && (sqlOf.get(statements[0]!) ?? '').includes("ELSE 'changed'")) {
            left--;
            await other();
            if (options.breakAfter !== undefined) {
              const broken = [...statements];
              broken.splice(
                options.breakAfter,
                0,
                real.prepare("INSERT INTO folders (id) VALUES ('half')").bind(),
              );
              return target.batch(broken);
            }
          }
          return target.batch(statements);
        };
      const value = Reflect.get(target, key) as unknown;
      return typeof value === 'function' ? (value as () => unknown).bind(target) : value;
    },
  });
  return { ...h.db.env, INDEX_DB: db };
}

describe('access after a folder moves', () => {
  const NULL_SPACE = null;
  const routes: [string, string | null, string | null][] = [
    ['a team to another', 'design', 'sales'],
    ['a team to My Work', 'design', NULL_SPACE],
    ['My Work to a team', NULL_SPACE, 'sales'],
    ['someone’s shared My Work to a team', 'my_ada', 'sales'],
    ['a team to someone’s shared My Work', 'design', 'my_ada'],
  ];

  it.each(routes)('is what one file moved on its own has: %s', async (_, from, to) => {
    accounts();
    spaces.my_ada = ['ada', 'bob', 'cam'];
    const who = await people();
    const teams = [{ id: 'design' }, { id: 'sales' }, { id: 'my_ada' }];
    const mover = await person('bob', { teams });
    // Ada makes the files where she can, so whose they become shows too.
    const maker = from === null ? mover : who.ada;
    const makerSpace = from === 'my_ada' ? null : from;
    const alone = (await makeItem(maker.auth, { title: 'Alone', teamId: makerSpace })).id;
    const { root, sub, top, deep } = await tree(maker.auth, makerSpace);
    const files = [alone, top, deep];
    const links = new Map<string, string>();
    const byLink = (id: string) => ({ 'X-Share-Code': links.get(id)! });
    for (const id of files) {
      links.set(id, await share(maker.auth, id));
      await share(maker.auth, id, { public: true });
      // Opened by link once: Shared With Me is a person's own grant.
      await call(`/items/${id}`, { auth: who.gone.auth, headers: byLink(id) });
    }

    const single = await call(`/items/${alone}`, {
      method: 'PATCH',
      auth: mover.auth,
      body: { teamId: to },
    });
    expect(single.status).toBe(200);
    const res = await move(mover.auth, root, { teamId: to });
    expect(res.status).toBe(200);
    expect((await body<Moved>(res)).moved).toMatchObject({ files: 2, folders: 1 });

    const one = itemRow(alone);
    for (const id of [top, deep]) {
      const { owner_id, team_id, scope } = itemRow(id);
      expect({ owner_id, team_id, scope }).toEqual({
        owner_id: one.owner_id,
        team_id: one.team_id,
        scope: one.scope,
      });
      expect(rows('SELECT level, public FROM share_links WHERE item_id = ?', id)).toEqual(
        rows('SELECT level, public FROM share_links WHERE item_id = ?', alone),
      );
    }
    expect(itemRow(top).folder_id).toBe(root);
    expect(itemRow(deep).folder_id).toBe(sub);
    for (const id of [root, sub]) expect(folderRow(id).scope).toBe(one.scope);

    // Every kind of person, with and without the link, on every route a file answers.
    const everyone = {
      ...who,
      bob: mover,
      ada: await person('ada', { teams: teams.slice(0, 2) }),
      cam: await person('cam', { teams: [{ id: 'design' }, { id: 'my_ada' }] }),
      nobody: { id: '', auth: '' },
    };
    const reach = async (id: string, auth: string) => [
      (await call(`/items/${id}`, { auth })).status,
      (await call(`/items/${id}`, { auth, headers: byLink(id) })).status,
      (await call(`/items/${id}/share`, { auth })).status,
      (await call(`/items/${id}/history`, { auth })).status,
    ];
    const table: Record<string, number[]> = {};
    for (const [name, p] of Object.entries(everyone)) {
      const expected = await reach(alone, p.auth);
      table[name] = expected;
      for (const id of [top, deep])
        expect([name, await reach(id, p.auth)]).toEqual([name, expected]);
    }
    // And the right answer, not just the same one: the space it is in opens it, nobody else without the link.
    const inside = to === null ? ['bob'] : to === 'sales' ? SALES : ['ada', 'bob', 'cam'];
    for (const [name, [direct]] of Object.entries(table))
      expect([name, direct === 200]).toEqual([name, inside.includes(name)]);
    // The link opens it still, for someone with nothing else.
    expect(table.gone![1]).toBe(200);
  });

  it('lists the folder in the space it went to and not in the one it left', async () => {
    accounts();
    const { ada, cam, dan } = await people();
    const { root, sub } = await tree(ada.auth, 'design');
    await move(ada.auth, root, { teamId: 'sales' });
    const listed = async (auth: string) =>
      (await body<{ folders: Folder[] }>(await call('/folders', { auth }))).folders
        .map((f) => f.id)
        .sort();
    expect(await listed(cam.auth)).toEqual([]);
    expect(await listed(dan.auth)).toEqual([root, sub].sort());
    expect((await call(`/folders/${root}`, { method: 'DELETE', auth: cam.auth })).status).toBe(404);
  });

  it('keeps names, the tree and every file’s last change', async () => {
    accounts();
    const { ada } = await people();
    const { root, sub, top } = await tree(ada.auth, 'design');
    const before = itemRow(top).updated_at;
    const into = await makeFolder(ada.auth, { name: 'Q3', teamId: 'sales' });
    await move(ada.auth, root, { teamId: 'sales', parentId: into });
    expect(folderRow(root)).toMatchObject({ name: 'Launch', parent_id: into });
    expect(folderRow(sub)).toMatchObject({ name: 'Drafts', parent_id: root });
    expect(itemRow(top).updated_at).toBe(before);
  });
});

describe('who may move a folder', () => {
  it('refuses anyone not in both spaces, on the server, and moves nothing', async () => {
    accounts();
    const who = await people();
    const { root } = await tree(who.ada.auth, 'design');
    const answers: Record<string, number[]> = {};
    for (const [name, p] of Object.entries(who)) {
      if (name === 'ada' || name === 'bob') continue;
      answers[name] = [
        (await planOf(p.auth, root, 'sales')).status,
        (await move(p.auth, root, { teamId: 'sales' })).status,
      ];
    }
    expect(answers).toEqual({
      // In the space it is in, not the one it would go to.
      cam: [403, 403],
      // In the other one only, removed, a guest: the folder isn't there for them.
      dan: [404, 404],
      gone: [404, 404],
      guest: [404, 404],
    });
    expect(folderRow(root).scope).toBe('t:design');
  });

  it('lets a member move as an admin does, both ways', async () => {
    accounts();
    const { ada, bob } = await people();
    const { root } = await tree(ada.auth, 'design');
    expect((await move(bob.auth, root, { teamId: 'sales' })).status).toBe(200);
    expect((await move(ada.auth, root, { teamId: 'design' })).status).toBe(200);
  });

  it.each(['design', 'sales'])(
    'refuses someone removed from %s whose token still names it, for a folder and a file',
    async (left) => {
      accounts();
      const { ada, bob } = await people();
      const { root } = await tree(ada.auth, 'design');
      const file = (await makeItem(ada.auth, { teamId: 'design' })).id;
      spaces[left] = spaces[left]!.filter((m) => m !== 'bob');
      const res = await move(bob.auth, root, { teamId: 'sales' });
      expect(res.status).toBe(403);
      expect(await body(res)).toEqual({ error: 'not_team_member' });
      const one = await call(`/items/${file}`, {
        method: 'PATCH',
        auth: bob.auth,
        body: { teamId: 'sales' },
      });
      expect(one.status).toBe(403);
      expect(folderRow(root).scope).toBe('t:design');
    },
  );

  it('refuses a guest a team, and a folder of another space to go in', async () => {
    accounts();
    const { ada, guest } = await people();
    const mine = await makeFolder(guest.auth, { name: 'Mine' });
    expect((await move(guest.auth, mine, { teamId: 'sales' })).status).toBe(403);
    const { root } = await tree(ada.auth, 'design');
    const elsewhere = await makeFolder(ada.auth, { name: 'Elsewhere', teamId: 'design' });
    const res = await move(ada.auth, root, { teamId: 'sales', parentId: elsewhere });
    expect(res.status).toBe(404);
    expect(await body(res)).toEqual({ error: 'folder_not_found' });
  });

  it('refuses malformed fields', async () => {
    accounts();
    const { ada } = await people();
    const { root } = await tree(ada.auth, 'design');
    for (const bad of [
      { teamId: 7 },
      { teamId: 'sales', parentId: '../x' },
      { teamId: 'sales', expect: 4 },
      { teamId: 'sales', undo: 'a b' },
    ])
      expect((await move(ada.auth, root, bad)).status).toBe(400);
    for (const team of ['', 'a b', 'design'])
      expect((await planOf(ada.auth, root, team)).status).toBe(400);
  });

  it('moves nothing when an app acts for someone and the folder holds another app’s file, and says which', async () => {
    accounts();
    const { ada } = await people();
    const { root, deep, top } = await tree(ada.auth, 'design');
    const headers = {
      'X-Index-App': 'liveplanner',
      'X-Index-Person': 'ada',
      'X-Index-Teams': 'design,sales',
    };
    const asApp = (path: string, input?: Row) =>
      call(path, { method: input ? 'PATCH' : 'GET', auth: 'lp-key', headers, body: input });
    const shown = await body<{ plan: FolderMovePlan }>(
      await asApp(`/folders/${root}/move?team=sales`),
    );
    const blocked = [{ id: deep, app: 'livediagram', title: 'Notes', reason: 'other_app' }];
    expect(shown.plan).toMatchObject({ files: 2, blocked, blockedCount: 1 });
    const res = await asApp(`/folders/${root}`, { teamId: 'sales' });
    expect(res.status).toBe(409);
    expect(await body(res)).toEqual({ error: 'folder_blocked', blocked, blockedCount: 1 });
    expect(itemRow(top).scope).toBe('t:design');
  });
});

describe('the plan', () => {
  it('counts the people in it, for the move to say who will read about them', async () => {
    accounts();
    const { ada } = await people();
    const { root } = await tree(ada.auth, null);
    await makeItem(ada.auth, { app: 'livepeople', title: 'Priya Nair', folderId: root });
    expect(await plan(ada.auth, root, 'sales')).toMatchObject({ files: 3, people: 1 });
  });

  it('says how much moves, who gains and who loses access, and what happens to links', async () => {
    accounts();
    const { ada } = await people();
    const { root, top, deep } = await tree(ada.auth, 'design');
    await share(ada.auth, top);
    await share(ada.auth, deep, { public: true });
    expect(await plan(ada.auth, root, 'sales')).toEqual({
      files: 2,
      folders: 1,
      trashed: 1,
      tooLarge: false,
      blocked: [],
      blockedCount: 0,
      gains: { count: 1, names: ['DAN'] },
      loses: { count: 1, names: ['CAM'] },
      linked: 1,
      // A Community post follows its file.
      posts: 0,
      people: 0,
      version: expect.any(String) as string,
    });
    // Into My Work, shared with nobody: only its owner.
    expect(await plan(ada.auth, root, 'personal')).toMatchObject({
      gains: { count: 0, names: [] },
      loses: { count: 2, names: ['BOB', 'CAM'] },
      posts: 0,
    });
    const { bob } = await people();
    expect(await plan(bob.auth, root, 'my_bob')).toMatchObject({ posts: 0 });
    // Into a team whose organisation has Community publishing off, the post stops showing.
    publishingOff.add('sales');
    expect(await plan(ada.auth, root, 'sales')).toMatchObject({ posts: 1 });
    publishingOff.clear();
  });

  it('says it doesn’t know who while accounts can’t', async () => {
    accounts({ down: true });
    const { ada } = await people();
    const { root } = await tree(ada.auth, 'design');
    expect(await plan(ada.auth, root, 'sales')).toMatchObject({
      files: 2,
      gains: null,
      loses: null,
    });
  });

  it('is held to: a file added after it was read refuses the move', async () => {
    accounts();
    const { ada, cam } = await people();
    const { root, top } = await tree(ada.auth, 'design');
    const { version } = await plan(ada.auth, root, 'sales');
    await makeItem(cam.auth, { teamId: 'design', folderId: root });
    const res = await move(ada.auth, root, { teamId: 'sales', expect: version });
    expect(res.status).toBe(409);
    expect(await body(res)).toEqual({ error: 'folder_changed' });
    expect(itemRow(top).scope).toBe('t:design');
    const { version: now } = await plan(ada.auth, root, 'sales');
    expect((await move(ada.auth, root, { teamId: 'sales', expect: now })).status).toBe(200);
  });
});

describe('never half moved', () => {
  const states = (ids: string[]) =>
    new Set(
      rows(`SELECT scope FROM items WHERE id IN (${ids.map(() => '?')})`, ...ids).map(
        (r) => r.scope,
      ),
    );

  it.each([1, 2, 3, 5, 7])(
    'a failure after statement %i leaves everything where it was',
    async (n) => {
      accounts();
      const { ada } = await people();
      const { root, sub, top, deep } = await tree(ada.auth, 'design');
      const env = atMove(() => {}, { breakAfter: n });
      const res = await move(ada.auth, root, { teamId: 'sales' }, env);
      expect(res.status).toBeGreaterThanOrEqual(500);
      expect(states([top, deep])).toEqual(new Set(['t:design']));
      for (const id of [root, sub]) expect(folderRow(id).scope).toBe('t:design');
      expect(rows("SELECT id FROM events WHERE type = 'moved'")).toEqual([]);
      expect(rows("SELECT id FROM team_audit_events WHERE type = 'moved'")).toEqual([]);
      // Sent again, it finishes.
      expect((await move(ada.auth, root, { teamId: 'sales' })).status).toBe(200);
      expect(states([top, deep])).toEqual(new Set(['t:sales']));
    },
  );

  it('takes a file added while it was moving with it', async () => {
    accounts();
    const { ada, cam } = await people();
    const { root, sub } = await tree(ada.auth, 'design');
    let late = '';
    const env = atMove(async () => {
      late = (await makeItem(cam.auth, { teamId: 'design', folderId: sub })).id;
    });
    const res = await move(ada.auth, root, { teamId: 'sales' }, env);
    expect(await body<Moved>(res)).toMatchObject({ moved: { files: 3 } });
    expect(itemRow(late)).toMatchObject({ scope: 't:sales', folder_id: sub });
  });

  it('refuses instead when the person had agreed to what was in it before', async () => {
    accounts();
    const { ada, cam } = await people();
    const { root, top } = await tree(ada.auth, 'design');
    const { version } = await plan(ada.auth, root, 'sales');
    const env = atMove(() => makeItem(cam.auth, { teamId: 'design', folderId: root }));
    const res = await move(ada.auth, root, { teamId: 'sales', expect: version }, env);
    expect(res.status).toBe(409);
    expect(itemRow(top).scope).toBe('t:design');
  });

  it('gives up, moving nothing, when the folder changes every time', async () => {
    accounts();
    const { ada, cam } = await people();
    const { root, top } = await tree(ada.auth, 'design');
    const env = atMove(() => makeItem(cam.auth, { teamId: 'design', folderId: root }), {
      times: 9,
    });
    const res = await move(ada.auth, root, { teamId: 'sales' }, env);
    expect(res.status).toBe(409);
    expect(itemRow(top).scope).toBe('t:design');
  });

  it('two people moving it at once: the first wins whole, the second is told', async () => {
    accounts();
    const { ada, bob } = await people();
    const { root, top, deep } = await tree(ada.auth, 'design');
    const env = atMove(async () => {
      expect((await move(bob.auth, root, { teamId: null })).status).toBe(200);
    });
    const res = await move(ada.auth, root, { teamId: 'sales' }, env);
    expect(res.status).toBe(409);
    expect(await body(res)).toEqual({ error: 'folder_changed' });
    expect(states([top, deep])).toEqual(new Set(['p:bob']));
  });

  it('a file filed into it as it leaves never lands in the other space’s folder', async () => {
    accounts();
    const { ada, cam } = await people();
    const { root } = await tree(ada.auth, 'design');
    const loose = (await makeItem(cam.auth, { teamId: 'design' })).id;
    const db = h.db.env.INDEX_DB;
    let done = false;
    const env = {
      ...h.db.env,
      INDEX_DB: new Proxy(db, {
        get(target, key) {
          if (key === 'batch')
            return async (s: D1PreparedStatement[]) => {
              if (!done) {
                done = true;
                await move(ada.auth, root, { teamId: 'sales' });
              }
              return target.batch(s);
            };
          const value = Reflect.get(target, key) as unknown;
          return typeof value === 'function' ? (value as () => unknown).bind(target) : value;
        },
      }),
    };
    const filed = await call(`/items/${loose}`, {
      method: 'PATCH',
      auth: cam.auth,
      body: { folderId: root },
      env,
    });
    expect(folderRow(root).scope).toBe('t:sales');
    expect(filed.status).toBe(404);
    expect(itemRow(loose)).toMatchObject({ scope: 't:design', folder_id: null });
  });

  it('a file made in it as it leaves lands at the top of its own space', async () => {
    accounts();
    const { ada, cam } = await people();
    const { root } = await tree(ada.auth, 'design');
    const db = h.db.env.INDEX_DB;
    let done = false;
    const env = {
      ...h.db.env,
      INDEX_DB: new Proxy(db, {
        get(target, key) {
          if (key === 'batch')
            return async (s: D1PreparedStatement[]) => {
              if (!done) {
                done = true;
                await move(ada.auth, root, { teamId: 'sales' });
              }
              return target.batch(s);
            };
          const value = Reflect.get(target, key) as unknown;
          return typeof value === 'function' ? (value as () => unknown).bind(target) : value;
        },
      }),
    };
    const made = await call('/items', {
      method: 'POST',
      auth: cam.auth,
      body: { app: 'liveplanner', teamId: 'design', folderId: root },
      env,
    });
    expect(made.status).toBe(201);
    const { item } = await body<{ item: { id: string; folderId: string | null } }>(made);
    expect(item.folderId).toBeNull();
    expect(itemRow(item.id)).toMatchObject({ scope: 't:design', folder_id: null });
  });

  it('a move sent again after its answer was lost changes nothing', async () => {
    accounts();
    const { ada } = await people();
    const { root, top } = await tree(ada.auth, 'design');
    await move(ada.auth, root, { teamId: 'sales' });
    const again = await move(ada.auth, root, { teamId: 'sales' });
    expect(again.status).toBe(200);
    expect(await body(again)).not.toHaveProperty('moved');
    expect(rows("SELECT id FROM events WHERE type = 'moved' AND item_id = ?", top)).toHaveLength(1);
  });
});

describe('what stays behind', () => {
  it('leaves the Trash in its own space, and a restore there finds the top of it', async () => {
    accounts();
    const { ada, cam, dan } = await people();
    const { root, trashed } = await tree(ada.auth, 'design');
    await move(ada.auth, root, { teamId: 'sales' });
    expect(itemRow(trashed).scope).toBe('t:design');
    expect(
      (await call(`/items/${trashed}/restore`, { method: 'POST', auth: dan.auth })).status,
    ).toBe(404);
    const back = await call(`/items/${trashed}/restore`, { method: 'POST', auth: cam.auth });
    expect(back.status).toBe(200);
    expect(itemRow(trashed)).toMatchObject({ scope: 't:design', folder_id: null });
  });

  it('puts a restored file back in its folder once the folder is back', async () => {
    accounts();
    const { ada } = await people();
    const { root, sub, trashed } = await tree(ada.auth, 'design');
    await move(ada.auth, root, { teamId: 'sales' });
    await move(ada.auth, root, { teamId: 'design' });
    await call(`/items/${trashed}/restore`, { method: 'POST', auth: ada.auth });
    expect(itemRow(trashed).folder_id).toBe(sub);
  });
});

describe('the record of it', () => {
  it('logs each file in both teams, as one file’s move does', async () => {
    accounts();
    const { ada } = await people();
    const alone = (await makeItem(ada.auth, { title: 'Alone', teamId: 'design' })).id;
    const { root, top, deep } = await tree(ada.auth, 'design');
    await call(`/items/${alone}`, { method: 'PATCH', auth: ada.auth, body: { teamId: 'sales' } });
    await move(ada.auth, root, { teamId: 'sales' });
    const logged = (id: string) =>
      rows(
        `SELECT team_id, type, actor_id, json_extract(detail, '$.fromTeamId') AS f,
           json_extract(detail, '$.teamId') AS t FROM team_audit_events
         WHERE item_id = ? AND type = 'moved' ORDER BY team_id`,
        id,
      );
    expect(logged(alone)).toHaveLength(2);
    expect(logged(top)).toEqual(logged(alone));
    expect(logged(deep)).toEqual(logged(alone));
    const [said] = rows("SELECT detail FROM events WHERE item_id = ? AND type = 'moved'", deep);
    expect(JSON.parse(said!.detail as string)).toMatchObject({ folderName: 'Drafts' });
  });
});

describe('undo', () => {
  it('puts the folder, its files and whose they were back', async () => {
    accounts();
    const { ada, bob } = await people();
    const { root, sub, top, deep } = await tree(ada.auth, 'design');
    const home = await makeFolder(ada.auth, { name: 'Home', teamId: 'design' });
    await move(ada.auth, root, { parentId: home });
    const before = [top, deep].map(itemRow);
    const { moved } = await body<Moved>(await move(bob.auth, root, { teamId: null }));
    expect(itemRow(top).owner_id).toBe('bob');
    const res = await move(bob.auth, root, { teamId: 'design', parentId: home, undo: moved.id });
    expect(res.status).toBe(200);
    expect([top, deep].map(itemRow)).toEqual(before);
    expect(folderRow(root)).toMatchObject({ parent_id: home, scope: 't:design' });
    expect(folderRow(sub)).toMatchObject({ parent_id: root, scope: 't:design' });
  });

  it('is the mover’s own, for an hour, and never takes a file that came since', async () => {
    accounts();
    const { ada, bob, dan } = await people();
    const { root, top } = await tree(ada.auth, 'design');
    const { moved } = await body<Moved>(await move(bob.auth, root, { teamId: 'sales' }));
    const undo = (auth: string) => move(auth, root, { teamId: 'design', undo: moved.id });
    expect((await undo(ada.auth)).status).toBe(409);
    const late = (await makeItem(dan.auth, { teamId: 'sales', folderId: root })).id;
    expect((await undo(bob.auth)).status).toBe(409);
    expect(itemRow(late).scope).toBe('t:sales');
    expect(itemRow(top).scope).toBe('t:sales');
    run('DELETE FROM items WHERE id = ?', late);
    run('UPDATE events SET occurred_at = occurred_at - ?', FOLDER_MOVE_UNDO_MS + 1000);
    expect((await undo(bob.auth)).status).toBe(409);
    run('UPDATE events SET occurred_at = occurred_at + ?', FOLDER_MOVE_UNDO_MS + 1000);
    expect((await undo(bob.auth)).status).toBe(200);
  });

  it('refuses someone removed from the space it came from', async () => {
    accounts();
    const { ada, bob } = await people();
    const { root } = await tree(ada.auth, 'design');
    const { moved } = await body<Moved>(await move(bob.auth, root, { teamId: 'sales' }));
    spaces.design = ['ada'];
    const res = await move(bob.auth, root, { teamId: 'design', undo: moved.id });
    expect(res.status).toBe(403);
    expect(folderRow(root).scope).toBe('t:sales');
  });

  it('brings an empty folder back', async () => {
    accounts();
    const { ada } = await people();
    const id = await makeFolder(ada.auth, { name: 'Empty', teamId: 'design' });
    const { moved } = await body<Moved>(await move(ada.auth, id, { teamId: 'sales' }));
    expect(moved).toMatchObject({ files: 0, folders: 0 });
    expect((await move(ada.auth, id, { teamId: 'design', undo: moved.id })).status).toBe(200);
  });
});

describe('a very large folder', () => {
  function fill(root: string, files: number, folders: number) {
    h.db.sql.exec('BEGIN');
    for (let i = 0; i < folders; i++)
      run(
        `INSERT INTO folders (id, name, parent_id, owner_id, team_id, scope, created_at, updated_at)
         VALUES (?, ?, ?, 'ada', 'design', 't:design', 1, 1)`,
        `sub${i}`,
        `Sub ${i}`,
        // Chains of ten, so it is deep as well as wide.
        i % 10 === 0 ? root : `sub${i - 1}`,
      );
    for (let i = 0; i < files; i++)
      run(
        `INSERT INTO items (id, app, kind, owner_id, team_id, scope, folder_id, title, summary, created_at, updated_at)
         VALUES (?, 'liveplanner', 'plan', 'ada', 'design', 't:design', ?, 'A file', '{}', 1, 1)`,
        `file${i}`,
        folders ? `sub${i % folders}` : root,
      );
    h.db.sql.exec('COMMIT');
  }

  it('moves whole at the most one move holds, and back', async () => {
    accounts();
    const { ada } = await people();
    const root = await makeFolder(ada.auth, { name: 'Archive', teamId: 'design' });
    fill(root, FOLDER_MOVE_FILES_MAX, 200);
    const shown = await plan(ada.auth, root, 'sales');
    expect(shown).toMatchObject({ files: FOLDER_MOVE_FILES_MAX, folders: 200, tooLarge: false });
    const res = await move(ada.auth, root, { teamId: 'sales', expect: shown.version });
    const { moved } = await body<Moved>(res);
    expect(moved.files).toBe(FOLDER_MOVE_FILES_MAX);
    const scopes = () => rows('SELECT scope, COUNT(*) AS n FROM items GROUP BY scope');
    expect(scopes()).toEqual([{ scope: 't:sales', n: FOLDER_MOVE_FILES_MAX }]);
    expect(rows('SELECT DISTINCT scope FROM folders')).toEqual([{ scope: 't:sales' }]);
    expect((await move(ada.auth, root, { teamId: 'design', undo: moved.id })).status).toBe(200);
    expect(scopes()).toEqual([{ scope: 't:design', n: FOLDER_MOVE_FILES_MAX }]);
    await settle();
  });

  it.each([
    ['files', FOLDER_MOVE_FILES_MAX + 1, 1],
    ['subfolders', 1, FOLDER_MOVE_FOLDERS_MAX + 1],
  ])('is refused past that many %s, moving nothing', async (_, files, folders) => {
    accounts();
    const { ada } = await people();
    const root = await makeFolder(ada.auth, { name: 'Archive', teamId: 'design' });
    fill(root, files, folders);
    expect((await plan(ada.auth, root, 'sales')).tooLarge).toBe(true);
    const res = await move(ada.auth, root, { teamId: 'sales' });
    expect(await body(res)).toEqual({ error: 'folder_too_large' });
    expect(folderRow(root).scope).toBe('t:design');
  });
});

vi.setConfig({ testTimeout: 30_000 });
