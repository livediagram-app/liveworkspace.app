// Where a new file goes when nothing says where (liveworkspace/docs/specs/003-accounts/ending-a-space.md "The default
// space"), for every way of making one.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { body, call, h, person, useHarness } from './test-support';

useHarness();
afterEach(() => vi.restoreAllMocks());

const ADA = 'user_ada';
const BEA = 'user_bea';
const OWN = `my_${ADA}`;
const WORKS = { id: 'works', name: 'Works', role: 'member' as const };

const converted = (space = OWN) =>
  h.db.sql
    .prepare('INSERT INTO own_spaces (person_id, space_id, converted_at) VALUES (?, ?, 1)')
    .run(ADA, space);
let asked = 0;
const says = (spaceId: string | null, more: { ask?: boolean; own?: string | null } = {}) => {
  asked = 0;
  h.spaces = (door) => {
    if (door !== 'new-file-space') return null;
    asked++;
    return { spaceId, ask: false, own: null, ...more };
  };
};
const row = (id: string) =>
  h.db.sql.prepare('SELECT owner_id, team_id, scope, folder_id FROM items WHERE id = ?').get(id);
type By = { auth?: string; headers?: Record<string, string> };
const makes = async (input: Record<string, unknown> = {}, who?: By) => {
  const { auth, headers }: By = who ?? (await person(ADA));
  const res = await call('/items', {
    method: 'POST',
    auth,
    headers,
    body: { app: 'liveplanner', ...input },
  });
  const answer = await body(res);
  return res.status === 201 ? row((answer as { item: { id: string } }).item.id) : answer;
};
const inWorks = { owner_id: ADA, team_id: 'works', scope: 't:works' };

describe('a file nothing says a place for', () => {
  it('goes to the default space, whatever the token knows of it, and opens at once', async () => {
    converted('kept');
    says('works');
    const { auth } = await person(ADA);
    const res = await call('/items', { method: 'POST', auth, body: { app: 'liveplanner' } });
    const { item } = (await body(res)) as { item: { id: string; teamId: string } };
    expect(item.teamId).toBe('works');
    expect(row(item.id)).toMatchObject(inWorks);
  });

  it('goes to their own when that is the default, in either form', async () => {
    says(null, { own: OWN });
    expect(await makes()).toMatchObject({ team_id: null, scope: `p:${ADA}` });
    converted();
    expect(await makes()).toMatchObject({ team_id: OWN, scope: `t:${OWN}` });
    // Theirs is another by now, though neither the token nor the index has heard.
    says(null, { own: 'fresh' });
    expect(await makes()).toMatchObject({ team_id: 'fresh', scope: 't:fresh' });
  });

  it('goes where a place is named: their own only once accounts says it still is, another without asking', async () => {
    converted();
    says('works', { own: OWN });
    const ada = await person(ADA, {
      teams: [WORKS, { id: OWN, name: 'Ada', role: 'admin', own: true }],
    });
    expect(await makes({ folderId: null }, ada)).toMatchObject({ team_id: OWN });
    expect(await makes({ teamId: null }, ada)).toMatchObject({ team_id: OWN });
    expect(asked).toBe(2);
    expect(await makes({ teamId: 'works' }, ada)).toMatchObject({ team_id: 'works' });
    expect(asked).toBe(2);
  });

  it('goes to the default when the top of their own is asked for and they have none', async () => {
    converted('kept');
    says('works');
    for (const input of [{ folderId: null }, { teamId: null }])
      expect(await makes(input)).toMatchObject(inWorks);
  });

  it('never goes to the space they have just left, though their token and the index still call it theirs', async () => {
    converted();
    says('works');
    const ada = await person(ADA, { teams: [WORKS, { id: OWN, role: 'admin', own: true }] });
    for (const input of [{ folderId: null }, { teamId: null }, {}])
      expect(await makes(input, ada)).toMatchObject(inWorks);
  });

  it('is asked about where the page can ask, and nowhere else', async () => {
    converted('kept');
    says('works', { ask: true });
    expect(await makes({ ask: true })).toEqual({ error: 'pick_default_space' });
    expect(await makes()).toMatchObject(inWorks);
    says('works');
    expect(await makes({ ask: true })).toMatchObject(inWorks);
  });

  it('is theirs alone while accounts can’t say, never in a space others see', async () => {
    converted('kept');
    for (const answer of [
      () => new Response(null, { status: 503 }),
      () => new Response(null, { status: 404 }),
      () => new Response('no json'),
      () => ({ spaceId: 7, own: null }),
      () => {
        throw new Error('away');
      },
    ]) {
      h.spaces = answer;
      expect(await makes({ ask: true })).toMatchObject({ team_id: 'kept', scope: 't:kept' });
    }
    h.db.env.MERGE_KEY = '';
    expect(await makes()).toMatchObject({ team_id: 'kept' });
  });

  it('is the guest’s own for a guest', async () => {
    says('works');
    const guest = await person('guest_1', { guest: true });
    expect(await makes({}, guest)).toMatchObject({ team_id: null });
    expect(asked).toBe(0);
  });
});

describe('a file kept in this browser until now', () => {
  const makesOwn = (spaceId = 'fresh') => {
    h.spaces = (door) =>
      door === 'own-spaces'
        ? { people: [{ personId: ADA, spaceId }] }
        : { spaceId: 'works', ask: false, own: null };
  };
  const folderIn = (id: string, space: string) => {
    h.db.sql
      .prepare(
        `INSERT INTO folders (id, name, owner_id, team_id, scope, created_at, updated_at) VALUES (?, 'F', ?, ?, ?, 1, 1)`,
      )
      .run(id, ADA, space, `t:${space}`);
    h.db.sql
      .prepare(
        `INSERT INTO placement_defaults (person_id, default_key, folder_id, updated_at) VALUES (?, 'liveplanner', ?, 1)
         ON CONFLICT (person_id, default_key) DO UPDATE SET folder_id = excluded.folder_id`,
      )
      .run(ADA, id);
  };

  it('goes to a space of their own, made for them when they have none, whatever their default is', async () => {
    converted('kept');
    makesOwn();
    expect(await makes({ synced: true })).toMatchObject({ team_id: 'fresh', scope: 't:fresh' });
  });

  it('never goes to one they have just left', async () => {
    converted();
    makesOwn();
    const ada = await person(ADA, { teams: [WORKS, { id: OWN, role: 'admin', own: true }] });
    expect(await makes({ synced: true }, ada)).toMatchObject({ team_id: 'fresh' });
  });

  it('goes to their default folder for its kind only in their own space', async () => {
    converted('fresh');
    makesOwn();
    const ada = await person(ADA, { teams: [WORKS, { id: 'fresh', role: 'admin', own: true }] });
    const sync = { synced: true, intent: 'board' };
    folderIn('shared', 'works');
    expect(await makes({ intent: 'board' }, ada)).toMatchObject({ folder_id: 'shared' });
    expect(await makes(sync, ada)).toMatchObject({ team_id: 'fresh', folder_id: null });
    folderIn('mine', 'fresh');
    expect(await makes(sync, ada)).toMatchObject({ team_id: 'fresh', folder_id: 'mine' });
  });

  it('is theirs in the old form, and a guest’s, with nobody asked', async () => {
    h.spaces = () => {
      throw new Error('asked');
    };
    expect(await makes({ synced: true })).toMatchObject({ team_id: null, scope: `p:${ADA}` });
    const guest = await person('guest_1', { guest: true });
    expect(await makes({ synced: true }, guest)).toMatchObject({ scope: 'p:guest_1' });
  });

  it('goes where it was told to, when it was', async () => {
    converted('fresh');
    makesOwn();
    const ada = await person(ADA, { teams: [WORKS] });
    expect(await makes({ synced: true, teamId: 'works' }, ada)).toMatchObject(inWorks);
  });
});

describe('a file about someone', () => {
  const people = { app: 'livemanage' };
  const noneOfTheirOwn = () => {
    converted('kept');
    h.spaces = (door) =>
      door === 'own-spaces'
        ? { people: [{ personId: ADA, spaceId: 'fresh' }] }
        : { spaceId: 'works', ask: true, own: null };
  };

  it('goes to a space of their own, made when they have none, and never asks', async () => {
    noneOfTheirOwn();
    for (const input of [{}, { teamId: null }, { folderId: null }, { ask: true }])
      expect(await makes({ ...people, ...input })).toMatchObject({
        team_id: 'fresh',
        scope: 't:fresh',
      });
  });

  it('goes where a space is named', async () => {
    noneOfTheirOwn();
    const ada = await person(ADA, { teams: [WORKS] });
    expect(await makes({ ...people, teamId: 'works' }, ada)).toMatchObject(inWorks);
  });

  it('is copied from a link into a space of their own too', async () => {
    const { auth } = await person(BEA);
    const { item } = await body<{ item: { id: string } }>(
      await call('/items', { method: 'POST', auth, body: people }),
    );
    const { link } = await body<{ link: { code: string } }>(
      await call(`/items/${item.id}/share`, { method: 'POST', auth, body: { level: 'view' } }),
    );
    noneOfTheirOwn();
    const copied = await body<{ item: { id: string } }>(
      await call(`/items/${item.id}/copy`, {
        method: 'POST',
        auth: (await person(ADA)).auth,
        headers: { 'X-Share-Code': link.code },
        env: {
          ...h.db.env,
          INDEX_KEY_LIVEMANAGE: 'people-key',
          APP_ORIGIN_LIVEMANAGE: 'https://www.livemanage.app',
        },
        body: { ask: true },
      }),
    );
    expect(row(copied.item.id)).toMatchObject({ team_id: 'fresh' });
  });
});

describe('something put in their own space on purpose', () => {
  // A move and a new folder say the person's own; somebody with none has one again from then on (ending-a-space.md).
  const folderIn = async (who?: By) => {
    const { auth }: By = who ?? (await person(ADA));
    const res = await call('/folders', { method: 'POST', auth, body: { name: 'Plans' } });
    const { folder } = (await body(res)) as { folder: { id: string } };
    return h.db.sql.prepare('SELECT scope FROM folders WHERE id = ?').get(folder.id);
  };

  it('makes them one when they have none, and asks each time which it is', async () => {
    converted('kept');
    const made: string[] = [];
    h.spaces = (door) => {
      made.push(door);
      return { people: [{ personId: ADA, spaceId: 'fresh' }] };
    };
    expect(await folderIn()).toEqual({ scope: 't:fresh' });
    expect(made).toEqual(['own-spaces']);
    const known = await person(ADA, {
      teams: [{ id: 'fresh', name: 'Ada', role: 'admin', own: true }],
    });
    expect(await folderIn(known)).toEqual({ scope: 't:fresh' });
    expect(made).toHaveLength(2);
  });

  it('is never the one they have just left, though their token and the index still call it theirs', async () => {
    converted();
    h.spaces = () => ({ people: [{ personId: ADA, spaceId: 'fresh' }] });
    const ada = await person(ADA, { teams: [WORKS, { id: OWN, role: 'admin', own: true }] });
    expect(await folderIn(ada)).toEqual({ scope: 't:fresh' });
    const id = ((await makes({ teamId: 'works', id: 'mine' }, ada)) as object) && 'mine';
    h.db.sql.prepare(`UPDATE own_spaces SET space_id = ?`).run(OWN);
    const moved = await call(`/items/${id}`, {
      method: 'PATCH',
      auth: ada.auth,
      body: { teamId: null },
    });
    expect(moved.status).toBe(200);
    expect(row(id)).toMatchObject({ team_id: 'fresh' });
  });

  it('is written by the person’s own row, never by reading everybody’s', async () => {
    converted();
    h.spaces = () => ({ people: [{ personId: ADA, spaceId: 'fresh' }] });
    const prepare = vi.spyOn(h.db.env.INDEX_DB, 'prepare');
    await folderIn();
    const sql = prepare.mock.calls.map(([q]) => q).find((q) => q.startsWith('UPDATE own_spaces'))!;
    const plan = h.db.sql.prepare(`EXPLAIN QUERY PLAN ${sql}`).all() as { detail: string }[];
    expect(plan.map((step) => step.detail).join()).toMatch(/SEARCH own_spaces USING .*person_id=/);
  });

  it('keeps the space a newer token names while accounts has no such door', async () => {
    converted();
    const newer = await person(ADA, { teams: [{ id: 'fresh', role: 'admin', own: true }] });
    expect(await folderIn(newer)).toEqual({ scope: 't:fresh' });
  });

  it('is kept under the one that is to be while accounts can’t make it', async () => {
    converted('kept');
    h.spaces = () => new Response(null, { status: 503 });
    expect(await folderIn()).toEqual({ scope: 't:kept' });
  });
});

describe('the other ways in', () => {
  const asApp = {
    headers: {
      Authorization: 'Bearer lp-key',
      'X-Index-App': 'liveplanner',
      'X-Index-Person': ADA,
    },
  };

  it('an API client, the CLI and an assistant, through their app', async () => {
    converted('kept');
    says('works', { ask: true });
    expect(await makes({ source: 'ai' }, asApp)).toMatchObject(inWorks);
    // An app is told which space is theirs, not whether they are in it yet: it is asked about.
    expect(await makes({ folderId: null }, asApp)).toMatchObject(inWorks);
  });

  it('an app making a file in a folder it names alone, while they are in its space', async () => {
    h.db.sql.exec(
      `INSERT INTO folders (id, name, owner_id, team_id, scope, created_at, updated_at)
       VALUES ('f', 'Kit', '${ADA}', 'works', 't:works', 1, 1)`,
    );
    const teams = { now: [WORKS] as object[] };
    h.appAnswer = (c) =>
      c.url.endsWith('/account/index/teams')
        ? Response.json({ teams: teams.now })
        : new Response(null, { status: 200 });
    expect(await makes({ folderId: 'f' }, asApp)).toMatchObject({
      ...inWorks,
      folder_id: 'f',
    });
    teams.now = [];
    expect(await makes({ folderId: 'f' }, asApp)).toEqual({ error: 'folder_not_found' });
    // A page names the space as well.
    expect(await makes({ folderId: 'f' })).toEqual({ error: 'folder_not_found' });
  });

  it('a copy made from a link', async () => {
    const { auth } = await person(BEA);
    const { item } = await body<{ item: { id: string } }>(
      await call('/items', { method: 'POST', auth, body: { app: 'liveplanner' } }),
    );
    const { id } = item;
    const { link } = await body<{ link: { code: string } }>(
      await call(`/items/${id}/share`, { method: 'POST', auth, body: { level: 'view' } }),
    );
    const copy = async (input: Record<string, unknown>) => {
      const res = await call(`/items/${id}/copy`, {
        method: 'POST',
        auth: (await person(ADA)).auth,
        headers: { 'X-Share-Code': link.code },
        body: input,
      });
      return { status: res.status, body: (await body(res)) as { item?: { id: string } } };
    };
    converted('kept');
    says('works', { ask: true });
    expect(await copy({ ask: true })).toMatchObject({
      status: 409,
      body: { error: 'pick_default_space' },
    });
    const made = await copy({});
    expect(row(made.body.item!.id)).toMatchObject(inWorks);
  });

  it('a kit: its folder and every part of it together', async () => {
    converted('kept');
    says('works', { ask: true });
    h.appAnswer = async (c) => {
      if (c.url.endsWith('/account/index/teams')) return Response.json({ teams: [WORKS] });
      if (!c.url.endsWith('/from-template')) return new Response(null, { status: 200 });
      const { folderId, name } = c.body as { folderId: string; name: string };
      const app = /live[a-z]+/.exec(new URL(c.url).host)![0];
      const made = (await makes(
        { app, folderId, title: name, id: `part-${app}` },
        {
          headers: {
            Authorization: `Bearer ${app === 'liveplanner' ? 'lp-key' : 'ld-key'}`,
            'X-Index-App': app,
            'X-Index-Person': ADA,
          },
        },
      )) as { team_id?: string };
      return made.team_id
        ? Response.json({ id: `part-${app}` }, { status: 201 })
        : new Response(null, { status: 503 });
    };
    const { auth } = await person(ADA);
    const kit = (input: object) => call('/kits', { method: 'POST', auth, body: input });
    const start = { kit: 'software-project', name: 'Launch', level: 'view' };
    expect((await kit({ ...start, ask: true })).status).toBe(409);
    const run = (await body(await kit(start))) as {
      folderId?: string;
      parts?: { itemId: string | null }[];
    };
    expect(h.db.sql.prepare('SELECT team_id FROM folders WHERE id = ?').get(run.folderId!)).toEqual(
      {
        team_id: 'works',
      },
    );
    const made = run.parts!.flatMap((p) => p.itemId ?? []);
    expect(made.length).toBeGreaterThan(0);
    for (const id of made) expect(row(id)).toMatchObject({ ...inWorks, folder_id: run.folderId });
  });
});
