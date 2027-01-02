// Converting a person's own space (liveworkspace/docs/specs/003-accounts/own-space.md): who can open each file is the
// same before and after, nothing is lost whenever it stops, and it can be put back. Every check goes through the
// Worker's own routes. Ada's space is being converted; Bea was added to it; Cy never was, or was removed.
import { beforeEach, describe, expect, it } from 'vitest';
import { budgetOf } from './budget';
import { countOwnSpace, convertOwnSpace, openPrivateArchives, putBackOwnSpace } from './own-spaces';
import { MAKER } from './makers';
import { buildListQuery } from './lists';
import { sweepDeletedTeams, sweepRanges } from './deleted-teams';
import { body, call, h, makeItem, person, settle, useHarness } from './test-support';

useHarness();

const plenty = () => budgetOf({ ms: 60_000, calls: 100 });

const ADA = 'user_ada';
const SPACE = `my_${ADA}`;
const TEAM = 'team_design';
const NEXT = '0c7ab7a2-6e0a-4f0c-9d0e-000000000001';
type Who = { id: string; auth: string | null; share?: string };

let ada: Who; // as she is before: her token names no space of her own
let bea: Who;
let cy: Who;

const adaWith = (own: string | null, teams: { id: string }[] = [{ id: TEAM }]) =>
  person(ADA, { teams: [...(own ? [{ id: own, own: true as const }] : []), ...teams] });

function accountsSays(teams: Record<string, { id: string; own?: true }[]>) {
  h.appAnswer = (c) => {
    if (c.url.endsWith('/api/account/index/teams')) {
      const { userId } = c.body as { userId: string };
      return Response.json({
        teams: (teams[userId] ?? []).map((t) => ({ name: t.id, role: 'member', ...t })),
      });
    }
    return new Response(null, { status: 200 });
  };
}

beforeEach(async () => {
  ada = await adaWith(null);
  bea = await person('user_bea', { teams: [{ id: SPACE }, { id: TEAM }] });
  cy = await person('user_cy', { teams: [{ id: TEAM }] });
  accountsSays({
    [ADA]: [{ id: SPACE, own: true }, { id: TEAM }],
    user_bea: [{ id: SPACE }, { id: TEAM }],
    user_cy: [{ id: TEAM }],
  });
});

const sql = <T = Record<string, unknown>>(text: string, ...args: string[]) =>
  h.db.sql.prepare(text).all(...args) as T[];
const rowOf = (id: string) =>
  sql('SELECT owner_id, team_id, scope, folder_id FROM items WHERE id = ?', id)[0];
const everyRow = () => [
  sql('SELECT * FROM items ORDER BY id'),
  sql('SELECT * FROM folders ORDER BY id'),
];

const own = (op: string, ownSpaceId = SPACE, personId = ADA) =>
  call('/internal/own-space', {
    method: 'POST',
    auth: 'merge-key',
    body: { personId, ownSpaceId, op },
  });
const convert = async () => expect((await own('convert')).status).toBe(200);

const ask = (who: Who, path: string, method = 'GET', sent?: unknown) =>
  call(path, {
    auth: who.auth,
    method,
    ...(who.share ? { headers: { 'X-Share-Code': who.share } } : {}),
    ...(sent === undefined ? {} : { body: sent }),
  });
const ok = async <T>(res: Response) => {
  expect(res.status, await res.clone().text()).toBeLessThan(300);
  return (res.status === 204 ? undefined : await body<T>(res)) as T;
};
const makeFolder = async (who: Who, input: Record<string, unknown>) =>
  (await ok<{ folder: { id: string } }>(await ask(who, '/folders', 'POST', input))).folder.id;

/** One of everything someone can have in their own space. */
async function fill() {
  const outer = await makeFolder(ada, { name: 'Plans' });
  const inner = await makeFolder(ada, { name: 'Old', parentId: outer });
  const live = (await makeItem(ada.auth!, { title: 'Roadmap live' })).id;
  const filed = (await makeItem(ada.auth!, { title: 'Roadmap filed', folderId: inner })).id;
  const trashed = (await makeItem(ada.auth!, { title: 'Roadmap trashed', folderId: outer })).id;
  await ok(await ask(ada, `/items/${filed}/share`, 'POST', { level: 'edit' }));
  expect((await ask(ada, `/items/${trashed}`, 'DELETE')).status).toBe(204);
  const archived = (await makeItem(ada.auth!, { title: 'Roadmap archived' })).id;
  await ok(await ask(ada, `/items/${archived}/archive`, 'POST'));
  const alone = (await makeItem(ada.auth!, { title: 'Roadmap alone' })).id;
  h.db.sql
    .prepare('UPDATE items SET archived_at = 1, scope = ? WHERE id = ?')
    .run(`a:${ADA}`, alone);
  const team = (await makeItem(ada.auth!, { title: 'Roadmap team', teamId: TEAM })).id;
  await ok(await ask(ada, `/pins/${live}`, 'PUT'));
  await ok(await ask(ada, `/items/${live}/grant`, 'POST', {}));
  await settle();
  return { outer, inner, live, filed, trashed, archived, alone, team };
}

const LISTS = [
  '/items',
  '/items?view=unsorted',
  '/items?view=trash',
  '/items?view=archived',
  '/items?view=search&q=roadmap',
  '/items?view=recent',
  '/items?view=shared',
  '/items?team=personal',
  `/items?team=${SPACE}`,
  `/items?team=${TEAM}`,
  '/items?view=trash&team=personal',
  `/items?view=trash&team=${SPACE}`,
  `/items?view=archived&team=${SPACE}`,
  '/items?space=mine',
  `/items?space=team:${SPACE}`,
  '/items?space=shared',
  '/items?owner=me',
  '/folders',
  '/folders?team=personal',
  `/folders?team=${SPACE}`,
  '/space-dash',
  '/space-dash?all=1',
  `/space-dash?team=${SPACE}`,
  '/spaces/previews',
  '/pins',
  '/inbox',
];

/** Everything someone sees and may open: each list, and each file by each door that only reads. */
async function sees(who: Who, made: Awaited<ReturnType<typeof fill>>) {
  const out: Record<string, unknown> = {};
  const read = async (path: string, method = 'GET', sent?: unknown) => {
    const res = await ask(who, path, method, sent);
    const text = await res.text();
    // A grant is signed afresh each time: that there is one is what counts.
    out[`${method} ${path}`] = path.endsWith('/grant')
      ? res.status
      : [res.status, text ? JSON.parse(text) : null];
  };
  for (const path of LISTS) await read(path);
  await read(`/folders/previews?ids=${made.outer},${made.inner}`);
  await read('/items/lookup', 'POST', { ids: Object.values(made) });
  for (const id of [made.live, made.filed, made.trashed, made.archived, made.alone, made.team]) {
    await read(`/items/${id}`);
    await read(`/items/${id}/history`);
    await read(`/items/${id}/share`);
    if (who.id !== ADA) await read(`/items/${id}/grant`, 'POST', {});
  }
  await settle();
  return out;
}

describe('converting', () => {
  it('changes nothing anybody sees or may open: its owner, someone in it, a stranger, a link’s visitor', async () => {
    const made = await fill();
    // What only she saw has joined her Archive by then (below).
    await openPrivateArchives(h.db.env, plenty());
    const code = sql<{ code: string }>('SELECT code FROM share_links')[0]!.code;
    const people: Who[] = [bea, cy, { id: 'link', auth: null, share: code }];
    const before = [];
    for (const who of people) before.push(await sees(who, made));
    const hers = await sees(ada, made);
    // Her token names the space for as long as it takes for the rest to run out, before a row changes.
    const named = await adaWith(SPACE);
    expect(await sees(named, made)).toEqual(hers);
    await convert();
    expect(await sees(named, made)).toEqual(hers);
    for (const [i, who] of people.entries()) expect(await sees(who, made)).toEqual(before[i]);
    // And it did convert.
    expect(rowOf(made.live)).toMatchObject({ owner_id: ADA, team_id: SPACE, scope: `t:${SPACE}` });
    expect(rowOf(made.archived)).toMatchObject({ team_id: SPACE, scope: `a:t:${SPACE}` });
    expect(rowOf(made.filed)).toMatchObject({ team_id: SPACE, folder_id: made.inner });
  });

  it('keeps every count, and opens what only its owner saw in the Archive to everyone in the space', async () => {
    const made = await fill();
    const before = await countOwnSpace(h.db.env, ADA);
    expect(before).toEqual({ live: 2, trashed: 1, archived: 2, folders: 2, alone: 1, old: 6 });
    expect((await ask(bea, `/items/${made.alone}`)).status).toBe(404);
    await convert();
    expect(await countOwnSpace(h.db.env, ADA)).toEqual({ ...before, alone: 0, old: 0 });
    expect(rowOf(made.alone)).toMatchObject({ team_id: SPACE, scope: `a:t:${SPACE}` });
    expect((await ask(bea, `/items/${made.alone}`)).status).toBe(200);
    expect((await ask(cy, `/items/${made.alone}`)).status).toBe(404);
    expect((await ask(await adaWith(SPACE), `/items/${made.alone}`)).status).toBe(200);
  });

  it('writes no event and touches no other column of a file', async () => {
    const made = await fill();
    const events = sql('SELECT * FROM events ORDER BY id');
    const plain = (rows: Record<string, unknown>[]) =>
      rows.map(({ team_id: _t, scope: _s, ...rest }) => rest);
    const before = everyRow().map(plain);
    await convert();
    expect(everyRow().map(plain)).toEqual(before);
    expect(sql('SELECT * FROM events ORDER BY id')).toEqual(events);
    expect(rowOf(made.team)).toMatchObject({ team_id: TEAM, scope: `t:${TEAM}` });
  });

  it('is whole or not at all when it stops part way, and finishes when run again', async () => {
    await fill();
    const before = everyRow();
    h.db.sql.exec(
      `CREATE TRIGGER crash BEFORE UPDATE ON folders BEGIN SELECT RAISE(ABORT, 'crash'); END`,
    );
    await expect(convertOwnSpace(h.db.env, ADA, SPACE)).rejects.toThrow(/crash/);
    expect(everyRow()).toEqual(before);
    expect(sql('SELECT * FROM own_spaces')).toEqual([]);
    expect(sql('SELECT * FROM own_space_undo')).toEqual([]);
    h.db.sql.exec('DROP TRIGGER crash');
    await convert();
    expect((await countOwnSpace(h.db.env, ADA)).old).toBe(0);
  });

  it('run twice, or two at once, changes nothing more', async () => {
    await fill();
    await Promise.all([convert(), convert()]);
    const after = [...everyRow(), sql('SELECT * FROM own_space_undo ORDER BY row_id')];
    await convert();
    expect([...everyRow(), sql('SELECT * FROM own_space_undo ORDER BY row_id')]).toEqual(after);
  });

  it('answers accounts’ key alone, and refuses what is no person or no operation', async () => {
    const sent = { personId: ADA, ownSpaceId: SPACE, op: 'convert' };
    for (const auth of [null, ada.auth, 'lp-key'])
      expect((await call('/internal/own-space', { method: 'POST', auth, body: sent })).status).toBe(
        401,
      );
    for (const wrong of [{ personId: 'team_1' }, { op: 'wipe' }, { ownSpaceId: 7 }])
      expect(
        (
          await call('/internal/own-space', {
            method: 'POST',
            auth: 'merge-key',
            body: { ...sent, ...wrong },
          })
        ).status,
      ).toBe(400);
    expect(sql('SELECT * FROM own_spaces')).toEqual([]);
  });
});

describe('media, which accounts reaches through here', () => {
  const tell = (env: Partial<typeof h.db.env>) =>
    call('/internal/own-space', {
      method: 'POST',
      auth: 'merge-key',
      body: { personId: ADA, ownSpaceId: SPACE, op: 'convert', service: 'media' },
      env: { ...h.db.env, ...env },
    });
  const media = (answer: () => Response) => {
    const heard: { auth: string | null; body: unknown }[] = [];
    const fetcher = {
      fetch: async (_url: string, init: RequestInit) => {
        const auth = new Headers(init.headers).get('authorization');
        heard.push({ auth, body: JSON.parse(String(init.body)) });
        return answer();
      },
    } as unknown as Fetcher;
    return { heard, env: { MEDIA: fetcher, INDEX_KEY_MEDIA: 'media-key' } };
  };

  it('is told with the key the two share, and its own answer comes back', async () => {
    const { heard, env } = media(() => Response.json({ counts: { images: 2 } }));
    const res = await tell(env);
    expect([res.status, await res.json()]).toEqual([200, { counts: { images: 2 } }]);
    expect(heard).toEqual([
      { auth: 'Bearer media-key', body: { personId: ADA, ownSpaceId: SPACE, op: 'convert' } },
    ]);
  });

  it('alone is asked to open a gallery', async () => {
    const { heard, env } = media(() => Response.json({ ok: true }));
    const open = (more: object) =>
      call('/internal/own-space', {
        method: 'POST',
        auth: 'merge-key',
        body: { personId: ADA, ownSpaceId: SPACE, op: 'open', ...more },
        env: { ...h.db.env, ...env },
      });
    expect((await open({ service: 'media' })).status).toBe(200);
    expect((await open({})).status).toBe(400);
    expect(heard.map((h) => h.body)).toEqual([{ personId: ADA, ownSpaceId: SPACE, op: 'open' }]);
  });

  it('is away when it refuses, breaks or isn’t here, and nothing here moves for it', async () => {
    const id = (await makeItem(ada.auth!)).id;
    const broken = media(() => {
      throw new Error('down');
    });
    const refuses = media(() => new Response(null, { status: 500 }));
    for (const env of [broken.env, refuses.env, { INDEX_KEY_MEDIA: 'media-key' }]) {
      const res = await tell(env);
      expect([res.status, await res.json()]).toEqual([503, { error: 'media_unavailable' }]);
    }
    expect(rowOf(id)).toMatchObject({ team_id: null });
    // Nor is anything deleted for a closed account whose space lives on, until media has kept its part.
    const purge = (env: Partial<typeof h.db.env>) =>
      call('/internal/purge-person', {
        method: 'POST',
        auth: 'merge-key',
        body: { personId: ADA, ownSpaceOpen: true },
        env: { ...h.db.env, ...env },
      });
    expect((await purge(refuses.env)).status).toBe(503);
    expect(rowOf(id)).toMatchObject({ owner_id: ADA, team_id: null });
    expect(sql('SELECT * FROM person_purges')).toEqual([]);
    expect((await purge(media(() => Response.json({})).env)).status).toBe(200);
    expect(rowOf(id)).toMatchObject({ owner_id: 'deleted', team_id: SPACE });
    await settle();
  });
});

it('names a space in the Inbox to those added to it and never to the person whose it is, in either form', async () => {
  const id = (await makeItem(ada.auth!)).id;
  for (const who of [ADA, bea.id])
    h.db.sql
      .exec(`INSERT INTO collab_actions (app, item_id, tab_id, element_id, action_id, element_label, name, status, assignee_id,
        assigner_id, created_at, updated_at)
      VALUES ('liveplanner', '${id}', 't', 'e', 'a-${who}', 'Box', 'Do it', 'open', '${who}', '${who}', 1, 1)`);
  const named = async (who: Who) =>
    (await ok<{ actions: { itemTeamId: string | null }[] }>(await ask(who, '/inbox'))).actions.map(
      (row) => row.itemTeamId,
    );
  const after = async () => [await named(await adaWith(SPACE)), await named(bea)];
  expect(await named(ada)).toEqual([null]);
  expect(await named(bea)).toEqual([SPACE]);
  await convert();
  expect(await after()).toEqual([[null], [SPACE]]);
});

describe('what is made once a person is converted', () => {
  it('never takes the old form, whoever makes it and however the request names the space', async () => {
    const folder = await makeFolder(ada, { name: 'Plans' });
    await convert();
    // `ada`: a tab open since before, whose token names no space of hers.
    for (const who of [ada, await adaWith(SPACE)])
      for (const input of [{}, { teamId: null }, { teamId: SPACE }, { folderId: folder }]) {
        const item = await makeItem(who.auth!, input);
        expect(rowOf(item.id), JSON.stringify(input)).toMatchObject({
          owner_id: ADA,
          team_id: SPACE,
          scope: `t:${SPACE}`,
        });
        // An older client goes on reading it as hers.
        expect(item['teamId']).toBeNull();
      }
    const beas = await makeItem(bea.auth!, { teamId: SPACE });
    expect(rowOf(beas.id)).toMatchObject({ owner_id: 'user_bea', team_id: SPACE });
    expect(beas['teamId']).toBe(SPACE);
    await makeFolder(ada, { name: 'New' });
    expect((await countOwnSpace(h.db.env, ADA)).old).toBe(0);
  });

  it('by an app acting for her that names none of her spaces is hers, and it reaches what is', async () => {
    const { live } = await fill();
    await convert();
    const app = (path: string, method = 'GET', sent?: unknown, who = ADA) =>
      call(path, {
        method,
        auth: 'lp-key',
        headers: { 'X-Index-App': 'liveplanner', 'X-Index-Person': who, 'X-Index-Teams': '' },
        ...(sent === undefined ? {} : { body: sent }),
      });
    expect((await app(`/items/${live}`)).status).toBe(200);
    const listed = await ok<{ items: { teamId: string | null }[] }>(await app('/items'));
    expect(listed.items).toHaveLength(2);
    expect(listed.items.every((i) => i.teamId === null)).toBe(true);
    const made = await ok<{ item: { id: string } }>(
      await app('/items', 'POST', { app: 'liveplanner' }),
    );
    expect(rowOf(made.item.id)).toMatchObject({ team_id: SPACE });
    // The app names nobody else's space, so it reaches none.
    expect((await app(`/items/${live}`, 'GET', undefined, 'user_bea')).status).toBe(404);
  });

  it('settles one whose place was read a moment before the conversion', async () => {
    const db = h.db.env.INDEX_DB;
    const real = db.batch.bind(db);
    let raced = false;
    // The conversion lands between the create's read and its write.
    db.batch = (async (statements: D1PreparedStatement[]) => {
      if (!raced) {
        raced = true;
        await convertOwnSpace(h.db.env, ADA, SPACE);
      }
      return real(statements);
    }) as typeof db.batch;
    const item = await makeItem(ada.auth!, {});
    db.batch = real;
    expect(raced).toBe(true);
    expect(rowOf(item.id)).toMatchObject({ team_id: SPACE, scope: `t:${SPACE}` });
  });

  it('moves in and out as from any space, and home when its team is deleted', async () => {
    await convert();
    const now = await adaWith(SPACE);
    const item = await makeItem(now.auth, { title: 'Moves' });
    const move = async (teamId: string | null) =>
      ok(await ask(now, `/items/${item.id}`, 'PATCH', { teamId }));
    await move(TEAM);
    expect(rowOf(item.id)).toMatchObject({ team_id: TEAM, owner_id: ADA });
    await move(null);
    expect(rowOf(item.id)).toMatchObject({ team_id: SPACE, scope: `t:${SPACE}` });
    await move(TEAM);
    h.appAnswer = (c) =>
      c.url.endsWith('/teams-deleted')
        ? Response.json({ deleted: [{ id: TEAM, deletedBy: ADA, organisations: [], admin: ADA }] })
        : c.url.endsWith('/index/people')
          ? Response.json({ people: [{ id: ADA, name: 'Ada' }] })
          : new Response(null, { status: 200 });
    await sweepDeletedTeams(h.db.env);
    expect(rowOf(item.id)).toMatchObject({ team_id: SPACE, scope: `t:${SPACE}`, owner_id: ADA });
  });
});

describe('someone taken out of the space made for them', () => {
  it('keeps nothing in it, by any door, and what they make after is in their new one', async () => {
    const made = await fill();
    await convert();
    expect((await own('point', NEXT)).status).toBe(200);
    accountsSays({ [ADA]: [{ id: NEXT, own: true }], user_bea: [{ id: SPACE }] });
    const now = await adaWith(NEXT, []);
    for (const id of [made.live, made.filed, made.trashed, made.archived])
      expect((await ask(now, `/items/${id}`)).status).toBe(404);
    expect((await ask(now, `/items?team=${SPACE}`)).status).toBe(403);
    expect((await ask(now, `/folders/${made.outer}`, 'PATCH', { name: 'x' })).status).toBe(404);
    expect((await ok<{ items: unknown[] }>(await ask(now, '/items'))).items).toEqual([]);
    // What she alone once saw stays in the space too.
    expect((await ask(now, `/items/${made.alone}`)).status).toBe(404);
    expect((await ask(bea, `/items/${made.alone}`)).status).toBe(200);

    const item = await makeItem(now.auth, {});
    expect(rowOf(item.id)).toMatchObject({ team_id: NEXT, scope: `t:${NEXT}` });
    expect(item['teamId']).toBeNull();
    expect((await ask(bea, `/items/${item.id}`)).status).toBe(404);
    expect((await ask(bea, `/items/${made.live}`)).status).toBe(200);
    // Nothing converts or puts back its way into, or out of, the space she left.
    await own('convert', NEXT);
    expect(await putBackOwnSpace(h.db.env, ADA)).toMatchObject({ left: expect.any(Number) });
    expect((await ask(now, `/items/${made.live}`)).status).toBe(404);
    expect(rowOf(made.live)).toMatchObject({ team_id: SPACE });
  });

  it('never leaves what she makes next in it, though the index has not heard yet', async () => {
    await convert();
    const item = await makeItem((await adaWith(NEXT, [])).auth, {});
    expect(rowOf(item.id)).toMatchObject({ team_id: NEXT });
    expect((await ask(bea, `/items/${item.id}`)).status).toBe(404);
  });

  it('is out of it at once even when it had not been converted yet', async () => {
    const made = await fill();
    await own('point', NEXT);
    accountsSays({ [ADA]: [{ id: NEXT, own: true }] });
    const now = await adaWith(NEXT, []);
    expect((await ask(now, `/items/${made.live}`)).status).toBe(404);
    expect((await ask(bea, `/items/${made.live}`)).status).toBe(200);
  });
});

describe('a file somebody else made there', () => {
  // A My Work not converted stores its owner for everything in it, whoever made it.
  const madeBy = async (who: Who, input: Record<string, unknown> = {}) =>
    (await makeItem(who.auth!, { teamId: who.id === ADA ? null : SPACE, ...input })).id;
  const ownerOf = (id: string) => rowOf(id)?.['owner_id'];

  it('is its maker’s once the space is an ordinary one, and everyone still opens it', async () => {
    const hers = await madeBy(ada);
    const beas = await madeBy(bea);
    const old = await madeBy(bea);
    const guests = await madeBy(bea);
    const closed = await madeBy(bea);
    expect([hers, beas, old].map(ownerOf)).toEqual([ADA, ADA, ADA]);
    // The event log keeps 30 days, and who made a file is kept beside it. From before it was, a guest's work is nobody's
    // account, and a closed one is no longer named.
    h.db.sql.prepare('DELETE FROM events WHERE item_id = ?').run(old);
    h.db.sql.exec(`INSERT INTO maker_backfill (space_id, shared_at) VALUES ('${SPACE}', 1)`);
    for (const id of [guests, closed])
      h.db.sql.prepare('UPDATE items SET made_by = NULL WHERE id = ?').run(id);
    for (const [id, actor] of [
      [guests, 'guest_1'],
      [closed, 'deleted'],
    ] as const)
      h.db.sql.prepare('UPDATE events SET actor_id = ? WHERE item_id = ?').run(actor, id);
    await convert();
    expect([hers, beas, old, guests, closed].map(ownerOf)).toEqual([
      ADA,
      'user_bea',
      'user_bea',
      ADA,
      ADA,
    ]);
    for (const who of [bea, await adaWith(SPACE)])
      for (const id of [hers, beas]) expect((await ask(who, `/items/${id}`)).status).toBe(200);
    // And goes back to what it was with the rest.
    expect(await body(await own('put_back'))).toMatchObject({ left: 0 });
    expect(rowOf(beas)).toMatchObject({ owner_id: ADA, team_id: null, scope: `p:${ADA}` });
  });

  it('follows the moves that made it somebody’s', async () => {
    const inTeam = (who: Who) => madeBy(who, { teamId: TEAM });
    const move = async (who: Who, id: string, teamId: string | null) =>
      ok(await ask(who, `/items/${id}`, 'PATCH', { teamId }));
    // Bea puts her own file there, and one of Cy's.
    const beas = await inTeam(bea);
    await move(bea, beas, SPACE);
    const cys = await inTeam(cy);
    await move(bea, cys, SPACE);
    // Bea brings one from her own space, which held it as hers.
    const home = (await makeItem(bea.auth!, {})).id;
    await move(bea, home, SPACE);
    // Ada took one of Bea's into her own space: into their own, it is theirs.
    const taken = await inTeam(bea);
    await move(ada, taken, null);
    // Filed in a folder since, by Ada: still Bea's.
    const folderId = await makeFolder(ada, { name: 'Plans' });
    await ok(await ask(ada, `/items/${beas}`, 'PATCH', { folderId }));
    expect([beas, cys, home, taken].map(ownerOf)).toEqual([ADA, ADA, ADA, ADA]);
    await convert();
    expect([beas, cys, home, taken].map(ownerOf)).toEqual(['user_bea', 'user_cy', 'user_bea', ADA]);
  });

  it('is its maker’s too when it lands as the space converts', async () => {
    const db = h.db.env.INDEX_DB;
    const batch = db.batch.bind(db);
    let raced = false;
    db.batch = (async (statements: D1PreparedStatement[]) => {
      if (!raced) {
        raced = true;
        await convertOwnSpace({ ...h.db.env, INDEX_DB: { ...db, batch } as never }, ADA, SPACE);
      }
      return batch(statements);
    }) as D1Database['batch'];
    const late = await madeBy(bea);
    db.batch = batch;
    expect(rowOf(late)).toMatchObject({ owner_id: 'user_bea', team_id: SPACE });
  });

  it('no longer names its maker, where putting it back would need it, once their account closes', async () => {
    const beas = await madeBy(bea);
    await convert();
    h.db.sql.exec(`INSERT INTO own_space_undo (person_id, what, row_id, owner_id, scope, made_by)
      VALUES ('user_zed', 'item', 'z', 'user_zed', 'p:user_zed', 'user_cy')`);
    const closes = await call('/internal/purge-person', {
      method: 'POST',
      auth: 'merge-key',
      body: { personId: 'user_bea', teamIds: [] },
    });
    expect(closes.status).toBeLessThan(300);
    expect(sql('SELECT row_id, made_by FROM own_space_undo ORDER BY row_id')).toEqual(
      expect.arrayContaining([
        { row_id: beas, made_by: 'deleted' },
        { row_id: 'z', made_by: 'user_cy' },
      ]),
    );
    expect(await body(await own('put_back'))).toMatchObject({ left: 0 });
    expect(ownerOf(beas)).toBe(ADA);
  });

  it('is found by an index, whatever the event log holds', () => {
    const plan = h.db.sql
      .prepare(`EXPLAIN QUERY PLAN SELECT ${MAKER('items')} FROM items WHERE id = 'x'`)
      .all()
      .map((row) => String((row as { detail: string }).detail));
    expect(plan.some((line) => /events_item \(item_id=\?\)/.test(line))).toBe(true);
    expect(plan.some((line) => /^SCAN (e|events|items)\b/.test(line))).toBe(false);
  });
});

describe('putting an account back', () => {
  it('restores every row exactly', async () => {
    await fill();
    await openPrivateArchives(h.db.env, plenty());
    const before = everyRow();
    await convert();
    expect(await body(await own('put_back'))).toMatchObject({ ok: true, left: 0 });
    expect(everyRow()).toEqual(before);
    expect(sql('SELECT * FROM own_spaces')).toEqual([]);
    expect(sql('SELECT * FROM own_space_undo')).toEqual([]);
    await convert();
    expect((await countOwnSpace(h.db.env, ADA)).old).toBe(0);
  });

  it('leaves what is new or somebody else’s, with the folders it is in, and everyone still opens all of it', async () => {
    const made = await fill();
    await convert();
    const now = await adaWith(SPACE);
    const loose = await makeItem(now.auth, { title: 'New, loose' });
    const deep = await makeItem(bea.auth!, { title: 'Bea’s', teamId: SPACE, folderId: made.inner });
    // One moved out since stays where it was moved to.
    await ok(await ask(now, `/items/${made.archived}`, 'PATCH', { teamId: TEAM }));
    const { left } = await putBackOwnSpace(h.db.env, ADA);
    expect(rowOf(made.live)).toMatchObject({ team_id: null, scope: `p:${ADA}` });
    expect(rowOf(made.archived)).toMatchObject({ team_id: TEAM });
    for (const id of [loose.id, deep.id, made.filed])
      expect(rowOf(id)).toMatchObject({ team_id: SPACE });
    // 2 new files, the folder and its parent, and the two of hers filed in them.
    expect(left).toBe(6);
    // A file and its folder always agree.
    expect(
      sql(`SELECT i.id FROM items i JOIN folders f ON f.id = i.folder_id
           WHERE replace(i.scope, 'a:', '') <> f.scope`),
    ).toEqual([]);
    for (const who of [now, bea])
      for (const id of [made.live, made.filed, loose.id, deep.id])
        expect((await ask(who, `/items/${id}`)).status, `${who.id} ${id}`).toBe(200);
    expect((await ask(cy, `/items/${made.live}`)).status).toBe(404);
    const all = await ok<{ items: { id: string }[] }>(await ask(now, '/items?team=personal'));
    expect(all.items.map((i) => i.id).sort()).toEqual(
      [made.live, made.filed, loose.id, deep.id].sort(),
    );
  });

  it('never sets off the sweep of deleted spaces', async () => {
    const made = await fill();
    await convert();
    await makeItem(ada.auth!, {});
    await putBackOwnSpace(h.db.env, ADA);
    const before = everyRow();
    h.appAnswer = () => Response.json({ deleted: [] });
    await sweepDeletedTeams(h.db.env);
    expect(everyRow()).toEqual(before);
    expect(made.live).toBeTruthy();
  });
});

describe('a guest', () => {
  const GUEST = 'guest_11111111-2222-4333-8444-555555555555';
  const guest = () => person(GUEST, { guest: true });
  const merge = (userId: string) =>
    call('/internal/merge', {
      method: 'POST',
      auth: 'merge-key',
      body: { guestId: GUEST, userId },
    });
  const guestConverts = () => own('convert', `my_${GUEST}`, GUEST);

  /** A guest's file in a folder and one archived, made before or after their space converts. */
  async function work(when: 'never' | 'before' | 'after') {
    const g = await guest();
    if (when === 'after') await guestConverts();
    const folder = await makeFolder(g, { name: 'Guest’s' });
    const filed = (await makeItem(g.auth, { folderId: folder })).id;
    const archived = (await makeItem(g.auth)).id;
    await ok(await ask(g, `/items/${archived}/archive`, 'POST'));
    if (when === 'before') await guestConverts();
    return { g, folder, filed, archived };
  }

  it('sees the same before and after, and nobody else ever does', async () => {
    const { g, filed } = await work('never');
    const read = async () => body(await ask(g, '/items'));
    const before = await read();
    await guestConverts();
    expect(rowOf(filed)).toMatchObject({ team_id: `my_${GUEST}` });
    expect(await read()).toEqual(before);
    const sly = await person('user_cy', { teams: [{ id: TEAM }] });
    expect((await ask(sly, `/items/${filed}`)).status).toBe(404);
    expect((await ask(sly, `/items?team=my_${GUEST}`)).status).toBe(403);
  });

  for (const guestWhen of ['never', 'before', 'after'] as const)
    for (const account of ['old', 'converted', 'in a new one'] as const)
      it(`who signs in keeps every file and folder: guest converted ${guestWhen}, account ${account}`, async () => {
        const { folder, filed, archived } = await work(guestWhen);
        if (account !== 'old') await convert();
        if (account === 'in a new one') await own('point', NEXT);
        expect((await merge(ADA)).status).toBe(200);
        const space = { old: null, converted: SPACE, 'in a new one': NEXT }[account];
        const scope = space ? `t:${space}` : `p:${ADA}`;
        expect(rowOf(filed)).toEqual({ owner_id: ADA, team_id: space, scope, folder_id: folder });
        expect(rowOf(archived)).toMatchObject({
          owner_id: ADA,
          team_id: space,
          scope: `a:${scope}`,
        });
        expect(sql('SELECT scope, team_id FROM folders WHERE id = ?', folder)).toEqual([
          { scope, team_id: space },
        ]);
        expect(sql('SELECT * FROM own_spaces WHERE person_id = ?', GUEST)).toEqual([]);
        const now = account === 'old' ? ada : await adaWith(space);
        for (const id of [filed, archived])
          expect((await ask(now, `/items/${id}`)).status).toBe(200);
        // Into her own space, even with other people in it; never into one she has left.
        expect((await ask(bea, `/items/${filed}`)).status).toBe(
          account === 'in a new one' ? 404 : 200,
        );
        expect((await ask(await guest(), `/items/${filed}`)).status).toBe(404);
        // Told twice, it finds nothing left to move.
        const rows = everyRow();
        await merge(ADA);
        expect(everyRow()).toEqual(rows);
      });

  it('who never comes back leaves nothing', async () => {
    await work('before');
    // The request names no space, as one queued before this did.
    await purge(GUEST, []);
    expect(everyRow()).toEqual([[], []]);
    expect(sql('SELECT * FROM own_spaces')).toEqual([]);
    expect(sql('SELECT * FROM own_space_undo')).toEqual([]);
  });
});

async function purge(personId: string, teamIds: string[]) {
  const res = await call('/internal/purge-person', {
    method: 'POST',
    auth: 'merge-key',
    body: { personId, teamIds },
  });
  expect(await ok(res)).toMatchObject({ done: true });
  await settle();
}

describe('closing an account', () => {
  it('takes every file of a converted space nobody else is in', async () => {
    const made = await fill();
    await convert();
    await purge(ADA, [SPACE]);
    expect(sql('SELECT id, owner_id FROM items')).toEqual([{ id: made.team, owner_id: 'deleted' }]);
    expect(sql('SELECT * FROM folders')).toEqual([]);
    expect(sql('SELECT * FROM own_spaces')).toEqual([]);
  });

  it('leaves a converted space others are in to them, what was once hers alone included', async () => {
    const made = await fill();
    h.db.sql.prepare('INSERT INTO drive_teams (team_id, since) VALUES (?, 1)').run(SPACE);
    await convert();
    await purge(ADA, []);
    for (const id of [made.live, made.filed, made.archived, made.trashed, made.alone])
      expect(rowOf(id)).toMatchObject({ owner_id: 'deleted', team_id: SPACE });
    expect((await ask(bea, `/items/${made.live}`)).status).toBe(200);
    expect(sql('SELECT team_id FROM drive_teams')).toEqual([{ team_id: SPACE }]);
  });

  it('takes one still in the old form as it always did, whoever is in it', async () => {
    const made = await fill();
    await purge(ADA, []);
    expect(sql('SELECT id FROM items')).toEqual([{ id: made.team }]);
  });
});

describe('how much it reads', () => {
  it('reads both forms of a space through the scope’s index', async () => {
    const who = { id: ADA, kind: 'account' as const, teams: [TEAM], own: SPACE };
    for (const view of ['all', 'unsorted', 'archived', 'trash'] as const) {
      const q = buildListQuery(who, { view, limit: 50 });
      const plan = h.db.sql
        .prepare(`EXPLAIN QUERY PLAN ${q.sql}`)
        .all(...(q.args as string[]))
        .map((r) => String(r['detail']))
        .join('\n');
      expect(plan, view).toMatch(/items_\w+ \(scope=\?/);
      expect(plan, view).not.toMatch(/SCAN i\b/);
    }
  });

  it('converts and settles by the owner’s index and by id, never by reading everyone’s', () => {
    for (const table of ['items', 'folders']) {
      const plan = sql<{ detail: string }>(
        `EXPLAIN QUERY PLAN UPDATE ${table} SET team_id = 'x' WHERE owner_id = 'a' AND team_id IS NULL AND scope = 'p:a'`,
      )
        .map((r) => r.detail)
        .join('\n');
      expect(plan).toMatch(/SEARCH/);
      expect(plan).not.toMatch(/SCAN/);
    }
  });

  it('sweeps every team in turn however many people there are, and never misses a space', () => {
    const inRange = (id: string, now: number) =>
      sweepRanges(now).some((r) => `t:${id}` > r.from && `t:${id}` < r.to);
    for (const id of ['0a1b', 'ffff', 'team_1', SPACE, 'my_guest_1', 'my_user_zzz'])
      for (const now of [0, 1e12, 1.8e12]) expect(inRange(id, now), id).toBe(true);
    // The teams come first, on a budget people's spaces can't spend.
    const kinds = sweepRanges(1e12).map((r) => r.upTo);
    expect(kinds).toEqual([...kinds].sort((a, b) => a - b));
  });
});

describe('what only an owner saw in their Archive', () => {
  const open = () => openPrivateArchives(h.db.env, plenty());
  const alone = (id: string) =>
    h.db.sql
      .prepare('UPDATE items SET archived_at = 1, team_id = NULL, scope = ? WHERE id = ?')
      .run(`a:${ADA}`, id);

  it('joins the Archive of a My Work not converted yet, its count the same, and goes on with it', async () => {
    const made = await fill();
    const before = await countOwnSpace(h.db.env, ADA);
    expect(await open()).toEqual({ files: 1, left: false });
    expect(rowOf(made.alone)).toMatchObject({ team_id: null, scope: `a:p:${ADA}` });
    expect((await ask(bea, `/items/${made.alone}`)).status).toBe(200);
    expect((await ask(cy, `/items/${made.alone}`)).status).toBe(404);
    expect(await countOwnSpace(h.db.env, ADA)).toEqual({ ...before, alone: 0, old: 7 });
    expect(await open()).toEqual({ files: 0, left: false });
    await convert();
    expect(rowOf(made.alone)).toMatchObject({ scope: `a:t:${SPACE}` });
  });

  it('joins a converted space’s, in the Trash too, and can be put back with it', async () => {
    const made = await fill();
    await convert();
    for (const id of [made.alone, made.trashed]) alone(id);
    h.db.sql.exec('DELETE FROM own_space_undo WHERE row_id = ' + `'${made.alone}'`);
    expect(await open()).toEqual({ files: 2, left: false });
    for (const id of [made.alone, made.trashed])
      expect(rowOf(id)).toMatchObject({ team_id: SPACE, scope: `a:t:${SPACE}` });
    await putBackOwnSpace(h.db.env, ADA);
    expect(rowOf(made.alone)).toMatchObject({ team_id: null, scope: `a:p:${ADA}` });
  });

  it('follows someone out of the space made for them to the one they have now, never to those left in it', async () => {
    const made = await fill();
    await convert();
    await own('point', NEXT);
    alone(made.alone);
    await open();
    expect(rowOf(made.alone)).toMatchObject({ team_id: NEXT, scope: `a:t:${NEXT}` });
    expect((await ask(bea, `/items/${made.alone}`)).status).toBe(404);
  });

  it('waits for the next run when its budget is spent', async () => {
    await fill();
    expect(await openPrivateArchives(h.db.env, budgetOf({ ms: 1, calls: 0 }))).toEqual({
      files: 0,
      left: true,
    });
  });
});
