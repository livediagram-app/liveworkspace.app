// A person's own space ending as they chose, as the index sees it (liveworkspace/docs/specs/003-accounts/blueprints/
// ending-a-space.md "index"). The whole of it over every service is accounts' test/own-space/ending.test.ts.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { budgetOf } from './account-purge';
import { returnTeamsWork, sweepDeletedTeams } from './deleted-teams';
import worker from './index';
import { deleteTheirs, moveTheirs, readSpaceEnd, unfinishedEnds, type SpaceEnd } from './space-end';
import { convertOwnSpace, putBackOwnSpace } from './own-spaces';
import { BASE, body, call, h, person, useHarness } from './test-support';

useHarness();
afterEach(() => vi.restoreAllMocks());

const ADA = 'user_ada';
const BEA = 'user_bea';
const OWN = `my_${ADA}`;
const plenty = () => budgetOf({ ms: 60_000, calls: 1_000 });

const add = (id: string, owner: string, scope: string, extra: Record<string, unknown> = {}) => {
  const team = /^(?:a:)?t:(.+)$/.exec(scope)?.[1] ?? null;
  const row = {
    id,
    app: 'liveplanner',
    kind: 'plan',
    owner_id: owner,
    team_id: team,
    scope,
    title: id,
    summary: '{}',
    created_at: 1,
    updated_at: 1,
    archived_at: scope.startsWith('a:') ? 1 : null,
    ...extra,
  };
  h.db.sql
    .prepare(
      `INSERT INTO items (${Object.keys(row).join(', ')}) VALUES (${Object.keys(row)
        .map(() => '?')
        .join(', ')})`,
    )
    .run(...(Object.values(row) as (string | number | null)[]));
};
const made = (id: string, actor: string) =>
  h.db.sql
    .prepare(
      `INSERT INTO events (id, app, item_id, actor_id, type, title, occurred_at)
       VALUES (?, 'liveplanner', ?, ?, 'created', 'T', 1)`,
    )
    .run(`made-${id}`, id, actor);
/** Ada's My Work, shared long ago, with the files from before makers were kept still to settle (makers.ts). */
const unsettled = () =>
  h.db.sql.exec(`INSERT INTO maker_backfill (space_id, shared_at) VALUES ('${OWN}', 1)`);
const connect = (
  id: string,
  host: string,
  target: string,
  { tab, code }: { tab: string | null; code: string | null },
) =>
  h.db.sql
    .prepare(
      `INSERT INTO connections (id, host_item_id, host_tab_id, target_item_id, share_code, created_at)
       VALUES (?, ?, ?, ?, ?, 1)`,
    )
    .run(id, host, tab, target, code);
const rows = () =>
  h.db.sql.prepare('SELECT id, scope, owner_id FROM items ORDER BY id').all() as {
    id: string;
    scope: string;
    owner_id: string;
  }[];
const ends = async (input: unknown, key = 'merge-key') => {
  const res = await worker.fetch(
    new Request(`${BASE}/internal/space-end`, {
      method: 'POST',
      headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
      body: JSON.stringify(input),
    }),
    h.db.env,
    { waitUntil: () => {}, passThroughOnException: () => {} } as unknown as ExecutionContext,
  );
  return { status: res.status, body: (await res.json()) as Record<string, unknown> };
};
/** Accounts, once it has deleted the space with this choice. */
const accountsSay = (end: Partial<SpaceEnd> | null, open = [ADA, BEA]) => {
  h.appAnswer = (c) => {
    const { ids } = (c.body ?? {}) as { ids?: string[] };
    if (c.url.endsWith('/teams-deleted'))
      return Response.json({
        deleted: ids!
          .filter((id) => id === OWN)
          .map((id) => ({ id, admin: ADA, ...(end && { end }) })),
      });
    if (c.url.endsWith('/people'))
      return Response.json({
        people: ids!.filter((id) => open.includes(id)).map((id) => ({ id })),
      });
    return new Response(null, { status: 200 });
  };
};
beforeEach(() => {
  h.db.sql
    .prepare('INSERT INTO own_spaces (person_id, space_id, converted_at) VALUES (?, ?, 1)')
    .run(ADA, OWN);
  add('live', ADA, `t:${OWN}`);
  add('trashed', ADA, `t:${OWN}`, { trashed_at: 5 });
  add('archived', ADA, `a:t:${OWN}`);
  add('alone', ADA, `a:${ADA}`);
  add('beas', BEA, `t:${OWN}`);
  add('elsewhere', ADA, 't:works');
});

describe('the count', () => {
  it('is every file they made there, and writes down which only while it is right', async () => {
    const asked = { spaceId: OWN, personId: ADA };
    expect(await ends({ ...asked, count: 3 })).toEqual({
      status: 409,
      body: { error: 'files_changed', files: 4, unknown: 0 },
    });
    expect(h.db.sql.prepare('SELECT * FROM space_end_items').all()).toEqual([]);
    const right = await ends({ ...asked, count: 4 });
    expect(right).toEqual({ status: 200, body: { ticket: expect.any(String) } });
    expect(
      h.db.sql.prepare('SELECT item_id AS id FROM space_end_items ORDER BY item_id').all(),
    ).toEqual(['alone', 'archived', 'live', 'trashed'].map((id) => ({ id })));
    // Nothing has been deleted by asking.
    expect(rows()).toHaveLength(6);
  });

  it('keeps a list for each time it was asked, so a second press takes nothing from the first', async () => {
    const asked = { spaceId: OWN, personId: ADA };
    const { body: first } = await ends({ ...asked, count: 4 });
    // Pressed again, and refused; then once more, with a file made between.
    expect((await ends({ ...asked, count: 9 })).status).toBe(409);
    add('late', ADA, `t:${OWN}`);
    const { body: second } = await ends({ ...asked, count: 5 });
    expect(second['ticket']).not.toBe(first['ticket']);
    accountsSay({ personId: ADA, choice: 'delete', ticket: first['ticket'] as string, to: null });
    h.spaces = (door) => door === 'own-spaces' && { people: [{ personId: ADA, spaceId: 'fresh' }] };
    expect(await returnTeamsWork(h.db.env, [OWN], plenty())).toMatchObject({ done: true });
    // The four of the first press are gone, and the one it didn't know of went home.
    expect(rows()).toEqual([
      { id: 'beas', scope: `p:${BEA}`, owner_id: BEA },
      { id: 'elsewhere', scope: 't:works', owner_id: ADA },
      { id: 'late', scope: 't:fresh', owner_id: ADA },
    ]);
    for (const table of ['space_ends', 'space_end_lists', 'space_end_items'])
      expect(h.db.sql.prepare(`SELECT * FROM ${table}`).all(), table).toEqual([]);
  });

  it('is accounts’ alone to ask, of a space and a person', async () => {
    const asked = { spaceId: OWN, personId: ADA, count: 4 };
    expect((await ends(asked, 'lp-key')).status).toBe(401);
    for (const bad of [
      {},
      { ...asked, spaceId: 7 },
      { ...asked, count: 1.5 },
      { ...asked, unknown: 'some' },
      { ...asked, personId: '' },
    ])
      expect((await ends(bad)).status).toBe(400);
    const got = await call('/internal/space-end');
    expect(got.status).toBe(404);
  });

  it('leaves out what somebody else made, though the space came to hold it as theirs', async () => {
    // As a space converted before makers were kept left it, which the cron has still to settle.
    unsettled();
    add('beas2', ADA, `t:${OWN}`);
    made('beas2', BEA);
    made('live', ADA);
    const ada = await person(ADA, { teams: [{ id: OWN, own: true }] });
    expect(await body(await call(`/spaces/${OWN}/ending`, { auth: ada.auth }))).toEqual({
      mine: 4,
      others: 2,
      // The one only she saw, which nothing speaks of.
      unknown: 1,
    });
    const { body: said } = await ends({ spaceId: OWN, personId: ADA, count: 4, unknown: 1 });
    accountsSay({ personId: ADA, choice: 'delete', ticket: said['ticket'] as string, to: null });
    await returnTeamsWork(h.db.env, [OWN], plenty());
    expect(rows()).toEqual([
      { id: 'beas', scope: `p:${BEA}`, owner_id: BEA },
      { id: 'beas2', scope: `p:${BEA}`, owner_id: BEA },
      { id: 'elsewhere', scope: 't:works', owner_id: ADA },
    ]);
  });

  it('deletes nothing other people may have made until their number was told too', async () => {
    h.db.sql.exec(`UPDATE items SET made_by = 'unknown' WHERE id IN ('live', 'trashed')`);
    const ada = await person(ADA, { teams: [{ id: OWN, own: true }] });
    expect(await body(await call(`/spaces/${OWN}/ending`, { auth: ada.auth }))).toEqual({
      mine: 4,
      others: 1,
      unknown: 2,
    });
    const asked = { spaceId: OWN, personId: ADA, count: 4 };
    // A page from before they were counted sends no number, and one that says another was told another.
    for (const told of [{}, { unknown: 1 }, { unknown: 0 }])
      expect(await ends({ ...asked, ...told })).toEqual({
        status: 409,
        body: { error: 'files_changed', files: 4, unknown: 2 },
      });
    expect(h.db.sql.prepare('SELECT * FROM space_end_lists').all()).toEqual([]);
    const { status, body: said } = await ends({ ...asked, unknown: 2 });
    expect(status).toBe(200);
    accountsSay({ personId: ADA, choice: 'delete', ticket: said['ticket'] as string, to: null });
    await returnTeamsWork(h.db.env, [OWN], plenty());
    expect(rows().map((r) => r.id)).toEqual(['beas', 'elsewhere']);
  });

  it('keeps the mark on those moved instead, wherever they go', async () => {
    h.db.sql.exec(`UPDATE items SET made_by = 'unknown' WHERE id IN ('live', 'trashed')`);
    accountsSay({ personId: ADA, choice: 'move', to: 'works', ticket: null });
    await returnTeamsWork(h.db.env, [OWN], plenty());
    expect(
      h.db.sql.prepare(`SELECT id, team_id FROM items WHERE made_by = 'unknown' ORDER BY id`).all(),
    ).toEqual([
      { id: 'live', team_id: 'works' },
      { id: 'trashed', team_id: 'works' },
    ]);
  });

  it('is told to somebody in the space, and never to an app acting for them or a guest', async () => {
    const ada = await person(ADA, { teams: [{ id: OWN, own: true }] });
    expect(await body(await call(`/spaces/${OWN}/ending`, { auth: ada.auth }))).toEqual({
      mine: 4,
      others: 1,
      unknown: 0,
    });
    expect((await call('/spaces/t9/ending', { auth: ada.auth })).status).toBe(404);
    expect((await call(`/spaces/${OWN}/ending`, { method: 'POST', auth: ada.auth })).status).toBe(
      404,
    );
    const app = {
      headers: {
        Authorization: 'Bearer lp-key',
        'X-Index-App': 'liveplanner',
        'X-Index-Person': ADA,
      },
    };
    expect((await call(`/spaces/${OWN}/ending`, app)).status).toBe(403);
  });
});

describe('deleting for good', () => {
  it('takes only what is on the list accounts names, while it is theirs and there', async () => {
    const { body: said } = await ends({ spaceId: OWN, personId: ADA, count: 4 });
    // Made since; moved out since; given to somebody else since.
    add('late', ADA, `t:${OWN}`);
    h.db.sql.exec(`UPDATE items SET team_id = 'works', scope = 't:works' WHERE id = 'live'`);
    h.db.sql.exec(`UPDATE items SET owner_id = '${BEA}' WHERE id = 'archived'`);
    accountsSay({ personId: ADA, choice: 'delete', ticket: said['ticket'] as string, to: null });
    h.spaces = (door) => door === 'own-spaces' && { people: [{ personId: ADA, spaceId: 'fresh' }] };
    expect(await returnTeamsWork(h.db.env, [OWN], plenty())).toMatchObject({ done: true });
    expect(rows()).toEqual([
      { id: 'archived', scope: `a:${BEA}`, owner_id: BEA },
      { id: 'beas', scope: `p:${BEA}`, owner_id: BEA },
      { id: 'elsewhere', scope: 't:works', owner_id: ADA },
      { id: 'late', scope: 't:fresh', owner_id: ADA },
      { id: 'live', scope: 't:works', owner_id: ADA },
    ]);
    expect(
      h.db.sql.prepare('SELECT item_id AS id FROM purge_tombstones ORDER BY item_id').all(),
    ).toEqual([{ id: 'alone' }, { id: 'trashed' }]);
  });

  it('leaves the passes and connections of a file moved out since it was counted', async () => {
    add('bound', BEA, 't:works');
    const pass = (code: string, host: string) => {
      h.db.sql
        .prepare(
          `INSERT INTO share_links (code, item_id, level, created_at) VALUES (?, 'bound', 'view', 1)`,
        )
        .run(code);
      connect(code, host, 'bound', { tab: 'tab', code });
    };
    pass('AAAA', 'live');
    pass('BBBB', 'trashed');
    connect('c3', 'elsewhere', 'live', { tab: null, code: null });
    const { body: said } = await ends({ spaceId: OWN, personId: ADA, count: 4 });
    h.db.sql.exec(`UPDATE items SET team_id = 'works', scope = 't:works' WHERE id = 'live'`);
    accountsSay({ personId: ADA, choice: 'delete', ticket: said['ticket'] as string, to: null });
    await returnTeamsWork(h.db.env, [OWN], plenty());
    expect(h.db.sql.prepare('SELECT code FROM share_links').all()).toEqual([{ code: 'AAAA' }]);
    expect(h.db.sql.prepare('SELECT id FROM connections ORDER BY id').all()).toEqual([
      { id: 'AAAA' },
      { id: 'c3' },
    ]);
  });

  it('takes nothing for a list it was not told of: every file goes home', async () => {
    await ends({ spaceId: OWN, personId: ADA, count: 4 });
    accountsSay({ personId: ADA, choice: 'delete', ticket: 'another', to: null });
    h.spaces = () => ({ people: [{ personId: ADA, spaceId: 'fresh' }] });
    await returnTeamsWork(h.db.env, [OWN], plenty());
    expect(rows().map((r) => r.id)).toHaveLength(6);
    expect(rows().find((r) => r.id === 'live')).toMatchObject({ scope: 't:fresh' });
  });

  it('stops at its budget and is carried on', async () => {
    const { body: said } = await ends({ spaceId: OWN, personId: ADA, count: 4 });
    const end: SpaceEnd = {
      personId: ADA,
      choice: 'delete',
      to: null,
      ticket: said['ticket'] as string,
    };
    expect(await deleteTheirs(h.db.env, budgetOf({ ms: 1, calls: 0 }), OWN, end)).toEqual({
      items: 0,
      done: false,
    });
    expect(await deleteTheirs(h.db.env, plenty(), OWN, end)).toEqual({ items: 4, done: true });
  });
});

describe('moving them', () => {
  const end: SpaceEnd & { to: string } = {
    personId: ADA,
    choice: 'move',
    to: 'works',
    ticket: null,
  };

  it('takes along what nobody has an account for any more, as theirs', async () => {
    add('orphan', 'deleted', `t:${OWN}`);
    accountsSay(end);
    expect(await returnTeamsWork(h.db.env, [OWN], plenty())).toMatchObject({ done: true, left: 0 });
    expect(rows()).toEqual([
      // What only she saw stays hers alone: never where other people would see it.
      { id: 'alone', scope: `a:${ADA}`, owner_id: ADA },
      { id: 'archived', scope: 'a:t:works', owner_id: ADA },
      { id: 'beas', scope: `p:${BEA}`, owner_id: BEA },
      { id: 'elsewhere', scope: 't:works', owner_id: ADA },
      { id: 'live', scope: 't:works', owner_id: ADA },
      { id: 'orphan', scope: 't:works', owner_id: ADA },
      { id: 'trashed', scope: 't:works', owner_id: ADA },
    ]);
  });

  it('sends home what somebody else made, though the space came to hold it as theirs', async () => {
    unsettled();
    add('beas2', ADA, `a:t:${OWN}`);
    made('beas2', BEA);
    accountsSay(end);
    await returnTeamsWork(h.db.env, [OWN], plenty());
    expect(rows().find((r) => r.id === 'beas2')).toEqual({
      id: 'beas2',
      scope: `a:${BEA}`,
      owner_id: BEA,
    });
  });

  it('makes them the owner’s in somebody’s My Work not converted yet, as every file there is', async () => {
    h.db.sql
      .prepare(
        `INSERT INTO folders (id, name, owner_id, team_id, scope, created_at, updated_at) VALUES ('f', 'F', ?, ?, ?, 1, 1)`,
      )
      .run(ADA, OWN, `t:${OWN}`);
    h.db.sql.exec(`UPDATE items SET folder_id = 'f' WHERE id = 'live'`);
    await moveTheirs(h.db.env, plenty(), OWN, { ...end, to: `my_${BEA}` }, [ADA]);
    expect(rows().find((r) => r.id === 'live')).toMatchObject({
      scope: `p:${BEA}`,
      owner_id: BEA,
    });
    // Whose it was is kept: converted, it is theirs again.
    await convertOwnSpace(h.db.env, BEA, `my_${BEA}`);
    expect(rows().find((r) => r.id === 'live')).toMatchObject({
      scope: `t:my_${BEA}`,
      owner_id: ADA,
    });
    await putBackOwnSpace(h.db.env, BEA);
    expect(h.db.sql.prepare('SELECT owner_id, team_id, scope FROM folders').get()).toEqual({
      owner_id: BEA,
      team_id: null,
      scope: `p:${BEA}`,
    });
  });

  it('takes the form of a My Work that converts at the same moment, folders and all', async () => {
    h.db.sql
      .prepare(
        `INSERT INTO folders (id, name, owner_id, team_id, scope, created_at, updated_at) VALUES ('f', 'F', ?, ?, ?, 1, 1)`,
      )
      .run(ADA, OWN, `t:${OWN}`);
    h.db.sql.exec(`UPDATE items SET folder_id = 'f' WHERE id = 'live'`);
    const db = h.db.env.INDEX_DB;
    const real = db.batch.bind(db);
    const fill = () => {
      for (const id of ['live2', 'live3']) add(id, ADA, `t:${OWN}`);
    };
    // Bea's converts just before the `at`-th write of the move.
    for (const at of [0, 1]) {
      let n = 0;
      db.batch = (async (statements: D1PreparedStatement[]) => {
        if (n++ === at) await convertOwnSpace({ ...h.db.env, INDEX_DB: asIs }, BEA, `my_${BEA}`);
        return real(statements);
      }) as D1Database['batch'];
      const asIs = new Proxy(db, {
        get: (target, key) =>
          key === 'batch' ? real : (Reflect.get(target, key) as () => unknown).bind(target),
      });
      await moveTheirs(h.db.env, plenty(), OWN, { ...end, to: `my_${BEA}` }, [ADA]);
      db.batch = real;
      const moved = rows().filter((r) => !['elsewhere', 'alone', 'beas'].includes(r.id));
      for (const row of moved) expect(row.scope, `${at} ${row.id}`).toMatch(/^(a:)?t:my_user_bea$/);
      expect(h.db.sql.prepare(`SELECT scope FROM folders`).get()).toEqual({
        scope: 't:my_user_bea',
      });
      expect(h.db.sql.prepare(`SELECT folder_id FROM items WHERE id = 'live'`).get()).toEqual({
        folder_id: 'f',
      });
      // And once more, the other way round.
      h.db.sql.exec(`DELETE FROM own_spaces WHERE person_id = '${BEA}';
        UPDATE items SET owner_id = '${ADA}', team_id = '${OWN}', scope = CASE WHEN archived_at IS NULL THEN 't:${OWN}' ELSE 'a:t:${OWN}' END
          WHERE id IN ('live', 'trashed', 'archived');
        UPDATE folders SET owner_id = '${ADA}', team_id = '${OWN}', scope = 't:${OWN}'`);
      if (at === 0) fill();
    }
  });

  it('stops at its budget and is carried on, its folders kept', async () => {
    expect(await moveTheirs(h.db.env, budgetOf({ ms: 60_000, calls: 2 }), OWN, end, [ADA])).toEqual(
      { items: 0, done: false },
    );
    expect(await moveTheirs(h.db.env, plenty(), OWN, end, [ADA])).toEqual({ items: 3, done: true });
  });

  it('waits to send anybody’s home until accounts has said where that is', async () => {
    accountsSay(end);
    h.spaces = () => new Response(null, { status: 503 });
    expect(await returnTeamsWork(h.db.env, [OWN], plenty())).toMatchObject({ done: false });
    expect(rows().every((r) => r.id === 'elsewhere' || r.scope.includes(ADA))).toBe(true);
    // The cron takes it up from the space's own row, and goes on to every other team.
    h.spaces = null;
    expect(await sweepDeletedTeams(h.db.env)).toMatchObject({ done: true });
    expect(rows().find((r) => r.id === 'live')).toMatchObject({ scope: 't:works' });
    expect(h.db.sql.prepare('SELECT * FROM space_ends').all()).toEqual([]);
  });
});

describe('finishing', () => {
  const end = { personId: ADA, choice: 'move' as const, to: 'works', ticket: null };
  const doors = (answers: Record<string, unknown> = {}) => {
    const asked: [string, unknown][] = [];
    h.spaces = (door, sent) => {
      asked.push([door, sent]);
      return answers[door] ?? null;
    };
    return asked;
  };
  const underWay = () => h.db.sql.prepare('SELECT space_id FROM space_ends').all();

  it('makes them a space to hold what only they see, whether or not the index has heard theirs is another', async () => {
    accountsSay(end);
    const asked = doors({ 'own-spaces': { people: [{ personId: ADA, spaceId: 'fresh' }] } });
    expect(await returnTeamsWork(h.db.env, [OWN], plenty())).toMatchObject({ done: true });
    expect(asked).toContainEqual(['own-spaces', { ids: [ADA] }]);
    expect(h.db.sql.prepare('SELECT space_id FROM own_spaces').get()).toEqual({
      space_id: 'fresh',
    });
  });

  it('makes them none when nothing needs it', async () => {
    h.db.sql.exec(`DELETE FROM items WHERE id IN ('alone', 'beas')`);
    accountsSay(end);
    const asked = doors();
    await returnTeamsWork(h.db.env, [OWN], plenty());
    expect(asked.map(([door]) => door)).toEqual(['spaces-ended']);
  });

  it('tells accounts once it is done, whoever asked for it, and is not finished until both have answered', async () => {
    accountsSay(end);
    const away = () => new Response(null, { status: 503 });
    const people = { people: [{ personId: ADA, spaceId: 'fresh' }] };
    for (const answers of [{ 'own-spaces': people, 'spaces-ended': away() }]) {
      doors(answers);
      expect(await returnTeamsWork(h.db.env, [OWN], plenty())).toMatchObject({ done: false });
      expect(underWay()).toEqual([{ space_id: OWN }]);
    }
    h.db.sql.exec(`UPDATE own_spaces SET space_id = '${OWN}'`);
    h.db.sql.exec(`DELETE FROM items WHERE id = 'beas'`);
    doors({ 'own-spaces': away() });
    expect(await returnTeamsWork(h.db.env, [OWN], plenty())).toMatchObject({ done: false });
    expect(underWay()).toEqual([{ space_id: OWN }]);
    const asked = doors({ 'own-spaces': people, 'spaces-ended': { ok: true } });
    await sweepDeletedTeams(h.db.env);
    expect(asked).toContainEqual(['spaces-ended', { ids: [OWN] }]);
    expect(underWay()).toEqual([]);
  });

  it('is finished too when what they chose no longer stands, and everything went home', async () => {
    h.db.sql
      .prepare('INSERT INTO space_ends (space_id, person_id, asked_at) VALUES (?, ?, 1)')
      .run(OWN, ADA);
    accountsSay(null);
    const asked = doors({ 'own-spaces': { people: [{ personId: ADA, spaceId: 'fresh' }] } });
    expect(await returnTeamsWork(h.db.env, [OWN], plenty())).toMatchObject({ done: true });
    expect(asked).toContainEqual(['spaces-ended', { ids: [OWN] }]);
    expect(underWay()).toEqual([]);
  });
});

describe('what is kept meanwhile', () => {
  it('forgets a list nobody agreed to in a week, never an ending under way', async () => {
    for (let i = 0; i < 2; i++) await ends({ spaceId: OWN, personId: ADA, count: 4 });
    h.db.sql.exec(
      `INSERT INTO space_ends (space_id, person_id, asked_at) VALUES ('t2', '${ADA}', ${Date.now()})`,
    );
    const later = Date.now() + 8 * 24 * 60 * 60 * 1000;
    // One under way comes before one nobody has agreed to yet.
    expect(await unfinishedEnds(h.db.env, 1)).toEqual(['t2']);
    expect(await unfinishedEnds(h.db.env, 10, later)).toEqual(['t2', OWN]);
    expect(await unfinishedEnds(h.db.env, 10, later)).toEqual(['t2']);
    expect(h.db.sql.prepare('SELECT * FROM space_end_items').all()).toEqual([]);
  });

  it('reads accounts’ word carefully', () => {
    for (const odd of [
      null,
      undefined,
      7,
      {},
      { personId: ADA },
      { personId: ADA, choice: 'trash' },
    ])
      expect(readSpaceEnd(odd)).toBeNull();
    expect(readSpaceEnd({ personId: ADA, choice: 'move', to: 7 })).toEqual({
      personId: ADA,
      choice: 'move',
      to: null,
      ticket: null,
    });
  });
});
