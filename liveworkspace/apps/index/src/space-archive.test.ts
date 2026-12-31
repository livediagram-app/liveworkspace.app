// Each space's Archive (blueprints/archive.md): who sees, archives and brings back, by every door and role; a file
// archived before each space had one, which stays its maker's alone in a My Work others are in; the door older apps use;
// the audit log; the Trash; a deleted team; a moved folder; and what the reads cost.
import type { Item, SpaceDash } from '@liveworkspace/index-client';
import type { SQLInputValue } from 'node:sqlite';
import { beforeEach, describe, expect, it } from 'vitest';
import { buildArchivedCountQuery } from './archive-count';
import { archivesOf, privateArchiveScope } from './auth';
import { sweepDeletedTeams } from './deleted-teams';
import { buildListQuery } from './lists';
import { body, call, h, makeItem, person, settle, useHarness } from './test-support';

useHarness({ INDEX_KEY_DRIVE: 'drive-key' });

const ADA = 'user_ada';
const BEA = 'user_bea';
const MY_WORK = `my_${ADA}`;
const TEAM = 'team_design';

type Who = Awaited<ReturnType<typeof person>>;
let ada: Who;
let bea: Who;
let gone: Who;
let eve: Who;

beforeEach(async () => {
  ada = await person(ADA, { teams: [{ id: TEAM }] });
  // In the team and in Ada's My Work.
  bea = await person(BEA, { teams: [{ id: MY_WORK }, { id: TEAM }] });
  // Removed from both: to the index, someone whose token names neither, and accounts says no.
  gone = await person('user_gone');
  eve = await person('user_eve');
  // Accounts, asked who is in what now.
  const teamsOf: Record<string, string[]> = { [ADA]: [TEAM], [BEA]: [MY_WORK, TEAM] };
  h.appAnswer = (c) =>
    c.url.endsWith('/api/account/index/teams')
      ? Response.json({
          teams: (teamsOf[(c.body as { userId: string }).userId] ?? []).map((id) => ({
            id,
            name: id,
            role: 'member',
          })),
        })
      : new Response(null, { status: 200 });
});

const status = async (who: Who, path: string, method = 'GET', sent?: unknown) =>
  (await call(path, { auth: who.auth, method, ...(sent === undefined ? {} : { body: sent }) }))
    .status;
const ids = async (who: Who, path: string) =>
  (await body<{ items: Item[] }>(await call(path, { auth: who.auth }))).items.map((i) => i.id);
const itemOf = async (res: Response) => (await body<{ item: Item }>(res)).item;
const archive = (who: Who, id: string) =>
  call(`/items/${id}/archive`, { method: 'POST', auth: who.auth });
const patch = (who: Who, id: string, sent: unknown, query = '') =>
  call(`/items/${id}${query}`, { method: 'PATCH', auth: who.auth, body: sent });
const rowOf = (id: string) =>
  h.db.sql
    .prepare('SELECT owner_id, team_id, scope, folder_id, archived_at FROM items WHERE id = ?')
    .get(id) as {
    owner_id: string;
    team_id: string | null;
    scope: string;
    folder_id: string | null;
    archived_at: number | null;
  };
/** As an archive made before each space had an Archive left a file: no team, no folder, under its maker's own scope. */
const archivedBefore = (id: string) =>
  h.db.sql
    .prepare(
      "UPDATE items SET archived_at = 5, scope = 'a:' || owner_id, team_id = NULL, folder_id = NULL WHERE id = ?",
    )
    .run(id);

describe.each([
  ['a team', TEAM, `t:${TEAM}`],
  ['someone’s My Work', MY_WORK, `p:${ADA}`],
])('%s’s Archive', (_name, space, scope) => {
  const own = (who: Who) => (space === MY_WORK && who === ada ? 'personal' : space);
  const made = () => makeItem(ada.auth, space === TEAM ? { teamId: TEAM } : {});

  it('takes what any member archives, keeps its owner and space, and shows it to every member', async () => {
    const item = await made();
    const out = await itemOf(await archive(bea, item.id));
    expect(out).toMatchObject({ id: item.id, teamId: space, folderId: null });
    expect(rowOf(item.id)).toMatchObject({
      owner_id: ADA,
      team_id: space === TEAM ? TEAM : null,
      scope: `a:${scope}`,
    });
    for (const who of [ada, bea]) {
      expect(await ids(who, `/items?view=archived&team=${own(who)}`)).toEqual([item.id]);
      expect(await ids(who, '/items?view=archived')).toEqual([item.id]);
      expect(await ids(who, `/items?view=all&team=${own(who)}`)).toEqual([]);
      expect(await status(who, `/items/${item.id}`)).toBe(200);
      // Closed to all of them alike.
      for (const [door, method] of [
        ['grant', 'POST'],
        ['open', 'POST'],
        ['copy', 'POST'],
        ['share', 'POST'],
      ])
        expect(await status(who, `/items/${item.id}/${door}`, method, {}), door).toBe(409);
      expect(await status(who, `/recent-hidden/${item.id}`, 'PUT')).toBe(409);
    }
  });

  it('is brought back by any member to the top of the space’s Files, and opens again', async () => {
    const item = await made();
    await archive(ada, item.id);
    const out = await itemOf(await patch(bea, item.id, { folderId: null }));
    expect(out).toMatchObject({ archivedAt: null, teamId: space, folderId: null });
    expect(rowOf(item.id)).toMatchObject({ owner_id: ADA, scope });
    for (const who of [ada, bea]) {
      expect(await ids(who, `/items?view=unsorted&team=${own(who)}`)).toEqual([item.id]);
      expect(await status(who, `/items/${item.id}/grant`, 'POST', {})).toBe(200);
    }
    await settle();
    const standings = h.appCalls.filter((c) => c.url.endsWith(`/items/${item.id}/standing`));
    expect(standings.map((c) => (c.body as { archived: boolean }).archived)).toEqual([true, false]);
  });

  it('is not there for someone removed, a link’s visitor or a stranger, by any door', async () => {
    const item = await made();
    const { link } = await body<{ link: { code: string } }>(
      await call(`/items/${item.id}/share`, {
        method: 'POST',
        auth: ada.auth,
        body: { level: 'edit' },
      }),
    );
    const byLink = { 'X-Share-Code': link.code };
    const visitor = (path: string, method = 'GET', sent?: unknown) =>
      call(path, { method, auth: eve.auth, headers: byLink, ...(sent ? { body: sent } : {}) });
    // An Editor link opens it, and never archives it.
    expect((await visitor(`/items/${item.id}`)).status).toBe(200);
    expect((await visitor(`/items/${item.id}/archive`, 'POST')).status).toBe(403);
    await archive(ada, item.id);
    expect((await visitor(`/items/${item.id}`)).status).toBe(404);
    expect((await visitor(`/items/${item.id}`, 'PATCH', { folderId: null })).status).toBe(404);
    for (const who of [gone, eve]) {
      for (const [path, method, sent] of [
        [`/items/${item.id}`, 'GET', undefined],
        [`/items/${item.id}/grant`, 'POST', {}],
        [`/items/${item.id}/history`, 'GET', undefined],
        [`/items/${item.id}/archive`, 'POST', undefined],
        [`/items/${item.id}`, 'PATCH', { folderId: null }],
        [`/items/${item.id}`, 'DELETE', undefined],
      ] as const)
        expect(await status(who, path, method, sent), `${method} ${path}`).toBe(404);
      expect(await status(who, `/items?view=archived&team=${space}`)).toBe(403);
      expect(await ids(who, '/items?view=archived')).toEqual([]);
      expect(await ids(who, '/items?view=search')).toEqual([]);
    }
    expect(rowOf(item.id).archived_at).not.toBeNull();
  });

  it('sends a deleted one to the space’s Trash, from where it comes back archived', async () => {
    const item = await made();
    await archive(ada, item.id);
    expect(await status(bea, `/items/${item.id}`, 'DELETE')).toBe(204);
    for (const who of [ada, bea]) {
      expect(await ids(who, `/trash?team=${own(who)}`)).toEqual([item.id]);
      expect(await ids(who, `/items?view=archived&team=${own(who)}`)).toEqual([]);
    }
    expect(
      (await itemOf(await call(`/items/${item.id}/restore`, { method: 'POST', auth: bea.auth })))
        .archivedAt,
    ).not.toBeNull();
    expect(await ids(bea, `/items?view=archived&team=${space}`)).toEqual([item.id]);
    await status(bea, `/items/${item.id}`, 'DELETE');
    expect(
      await body(await call(`/trash?team=${space}`, { method: 'DELETE', auth: bea.auth })),
    ).toEqual({ purged: 1 });
  });

  it('counts for its Archive tab beside the Dashboard’s own reads', async () => {
    const dash = async (who: Who) =>
      body<SpaceDash>(
        await call(`/space-dash${own(who) === 'personal' ? '' : `?team=${space}`}`, {
          auth: who.auth,
        }),
      );
    const item = await made();
    expect((await dash(bea)).archived).toEqual({ count: 0, more: false });
    await archive(ada, item.id);
    for (const who of [ada, bea]) {
      const answer = await dash(who);
      expect(answer.archived).toEqual({ count: 1, more: false });
      expect(answer.items.count).toBe(0);
    }
  });
});

describe('a file archived before each space had an Archive', () => {
  it('is its maker’s alone in a My Work others are in, by every door, until they bring it back', async () => {
    const mine = await makeItem(ada.auth, { title: 'Private notes' });
    const fromTeam = await makeItem(ada.auth, { teamId: TEAM, title: 'Private plan' });
    archivedBefore(mine.id);
    archivedBefore(fromTeam.id);
    const after = await makeItem(ada.auth);
    await archive(ada, after.id);
    const all = [mine.id, fromTeam.id, after.id].sort();
    // Ada's Archive holds all three, and says they are in her My Work.
    expect((await ids(ada, '/items?view=archived&team=personal')).sort()).toEqual(all);
    // Bea, in her My Work and in the team, is shown the one archived since.
    for (const query of [
      '/items?view=archived',
      `/items?view=archived&team=${MY_WORK}`,
      `/items?view=search&team=${MY_WORK}`,
    ])
      expect(await ids(bea, query), query).toEqual([after.id]);
    expect(await ids(bea, `/items?view=archived&team=${TEAM}`)).toEqual([]);
    expect(await ids(bea, '/items?view=search&q=private')).toEqual([]);
    const dash = await body<SpaceDash>(
      await call(`/space-dash?team=${MY_WORK}`, { auth: bea.auth }),
    );
    expect(dash.archived!.count).toBe(1);
    for (const id of [mine.id, fromTeam.id]) {
      for (const [path, method, sent] of [
        [`/items/${id}`, 'GET', undefined],
        [`/items/${id}/grant`, 'POST', {}],
        [`/items/${id}/history`, 'GET', undefined],
        [`/items/${id}/archive`, 'POST', undefined],
        [`/items/${id}`, 'PATCH', { folderId: null }],
        [`/items/${id}`, 'DELETE', undefined],
      ] as const)
        expect(await status(bea, path, method, sent), `${method} ${path}`).toBe(404);
      expect(
        (
          await body<{ items: unknown[] }>(
            await call('/items/lookup', { method: 'POST', auth: bea.auth, body: { ids: [id] } }),
          )
        ).items,
      ).toEqual([]);
      // Renamed, trashed and restored, it is still hers alone.
      expect(await status(ada, `/items/${id}`, 'PATCH', { title: 'Renamed' })).toBe(200);
      expect(await status(ada, `/items/${id}`, 'DELETE')).toBe(204);
      expect(await ids(bea, `/trash?team=${MY_WORK}`)).toEqual([]);
      expect(await status(ada, `/items/${id}/restore`, 'POST')).toBe(200);
      expect(rowOf(id).scope).toBe(`a:${ADA}`);
    }
    // Brought back, it is in her My Work, whose people then see it.
    expect(await itemOf(await patch(ada, fromTeam.id, { folderId: null }))).toMatchObject({
      archivedAt: null,
      teamId: null,
    });
    expect(rowOf(fromTeam.id)).toMatchObject({ team_id: null, scope: `p:${ADA}` });
    expect(await status(bea, `/items/${fromTeam.id}`)).toBe(200);
    expect(await ids(bea, `/items?view=all&team=${TEAM}`)).toEqual([]);
  });

  it('needs no row changed: the same count before and after, each in one Archive', () => {
    const add = h.db.sql.prepare(
      `INSERT INTO items (id, app, kind, owner_id, team_id, scope, title, created_at, updated_at, archived_at)
       VALUES (?, 'liveplanner', 'plan', ?, ?, ?, ?, 1, 1, ?)`,
    );
    add.run('old', ADA, null, `a:${ADA}`, 'old', 5);
    add.run('new-own', ADA, null, `a:p:${ADA}`, 'new-own', 6);
    add.run('new-team', ADA, TEAM, `a:t:${TEAM}`, 'new-team', 6);
    add.run('live', ADA, null, `p:${ADA}`, 'live', null);
    // The PR's read-only counts.
    const counts = h.db.sql
      .prepare(
        `SELECT SUM(scope = 'a:' || owner_id) AS makers_alone, SUM(scope LIKE 'a:p:%') AS my_work,
           SUM(scope LIKE 'a:t:%') AS team,
           SUM(scope <> 'a:' || owner_id AND scope NOT LIKE 'a:p:%' AND scope NOT LIKE 'a:t:%') AS astray
         FROM items WHERE archived_at IS NOT NULL`,
      )
      .get();
    expect({ ...counts }).toEqual({ makers_alone: 1, my_work: 1, team: 1, astray: 0 });
  });
});

describe('the unarchive door (`?from=archived`)', () => {
  it('takes `teamId: null` as the file’s own space, as every older CLI and MCP sends it', async () => {
    const item = await makeItem(ada.auth, { teamId: TEAM });
    await archive(ada, item.id);
    const back = await patch(bea, item.id, { folderId: null, teamId: null }, '?from=archived');
    expect(await itemOf(back)).toMatchObject({ teamId: TEAM, archivedAt: null });
    expect(rowOf(item.id).owner_id).toBe(ADA);
  });

  it('takes a folder of My Work with `teamId: null` as naming My Work, as an older CLI sends it', async () => {
    const { folder } = await body<{ folder: { id: string } }>(
      await call('/folders', { method: 'POST', auth: bea.auth, body: { name: 'Mine' } }),
    );
    const item = await makeItem(ada.auth, { teamId: TEAM });
    await archive(ada, item.id);
    const back = await patch(bea, item.id, { folderId: folder.id, teamId: null }, '?from=archived');
    expect(await itemOf(back)).toMatchObject({ teamId: null, ownerId: BEA, folderId: folder.id });
  });

  it('goes to the person’s own My Work as `personal`, and to a team by its id', async () => {
    const item = await makeItem(ada.auth, { teamId: TEAM });
    await archive(ada, item.id);
    const back = await patch(bea, item.id, { teamId: 'personal' }, '?from=archived');
    expect(await itemOf(back)).toMatchObject({ teamId: null, ownerId: BEA, archivedAt: null });
    const own = await makeItem(ada.auth);
    archivedBefore(own.id);
    const filed = await patch(ada, own.id, { teamId: TEAM }, '?from=archived');
    expect(await itemOf(filed)).toMatchObject({ teamId: TEAM, archivedAt: null });
  });
});

it('closes one to somebody added to My Work since their token was minted, as to everyone in it', async () => {
  const item = await makeItem(ada.auth);
  await archive(ada, item.id);
  h.appAnswer = (c) =>
    c.url.endsWith('/api/account/index/teams')
      ? Response.json({ teams: [{ id: MY_WORK, name: 'Ada', role: 'member' }] })
      : new Response(null, { status: 200 });
  expect(await status(gone, `/recent-hidden/${item.id}`, 'PUT')).toBe(409);
  expect(await status(eve, `/items/${item.id}/grant`, 'POST', {})).toBe(409);
});

it('is missing to the space’s Google Drive mirror, so it leaves the folder there', async () => {
  const item = await makeItem(ada.auth, { teamId: TEAM });
  const asDrive = () =>
    call(`/items/${item.id}`, {
      auth: 'drive-key',
      headers: { 'X-Index-App': 'drive', 'X-Index-Person': ADA, 'X-Index-Drive-Team': TEAM },
    });
  expect((await asDrive()).status).toBe(200);
  await archive(ada, item.id);
  expect((await asDrive()).status).toBe(404);
});

it('says in the team’s audit log who archived a file and who brought it back', async () => {
  const item = await makeItem(ada.auth, { teamId: TEAM });
  await archive(bea, item.id);
  await patch(ada, item.id, { folderId: null });
  const rows = h.db.sql
    .prepare(
      "SELECT actor_id, detail FROM team_audit_events WHERE team_id = ? AND item_id = ? AND type = 'moved' ORDER BY occurred_at, rowid",
    )
    .all(TEAM, item.id) as { actor_id: string; detail: string }[];
  expect(rows.map((r) => [r.actor_id, JSON.parse(r.detail)])).toEqual([
    [BEA, expect.objectContaining({ archived: '1' })],
    [ADA, expect.objectContaining({ unarchived: '1' })],
  ]);
});

describe('a deleted team', () => {
  const accountsSay = () => {
    h.appAnswer = (c) => {
      if (c.url.endsWith('/index/teams-deleted'))
        return Response.json({
          deleted: (c.body as { ids: string[] }).ids
            .filter((id) => id === TEAM)
            .map((id) => ({ id, deletedBy: ADA, organisations: [], admin: ADA })),
        });
      if (c.url.endsWith('/index/people'))
        return Response.json({ people: (c.body as { ids: string[] }).ids.map((id) => ({ id })) });
      return Response.json({ teams: [] });
    };
  };

  it.each(['at once', 'by the cron'])(
    'gives what it archived back to its makers, still archived and theirs alone, %s',
    async (how) => {
      const adas = await makeItem(ada.auth, { teamId: TEAM });
      const beas = await makeItem(bea.auth, { teamId: TEAM });
      const binned = await makeItem(ada.auth, { teamId: TEAM });
      for (const { id } of [adas, beas, binned]) await archive(ada, id);
      await status(ada, `/items/${binned.id}`, 'DELETE');
      accountsSay();
      // The team holds nothing but its Archive.
      if (how === 'at once')
        expect(
          await body(
            await call('/internal/teams-deleted', {
              method: 'POST',
              auth: 'merge-key',
              body: { teamIds: [TEAM] },
            }),
          ),
        ).toEqual({ done: true, items: 3 });
      else
        expect(await sweepDeletedTeams(h.db.env, 1_790_000_000_000)).toMatchObject({
          items: 3,
          done: true,
        });
      expect(rowOf(adas.id)).toMatchObject({ owner_id: ADA, team_id: null, scope: `a:${ADA}` });
      expect(rowOf(beas.id)).toMatchObject({ owner_id: BEA, team_id: null, scope: `a:${BEA}` });
      expect(rowOf(adas.id).archived_at).not.toBeNull();
      expect(await ids(ada, '/items?view=archived&team=personal')).toEqual([adas.id]);
      expect(await ids(ada, '/trash?team=personal')).toEqual([binned.id]);
      // Bea is in Ada's My Work: nobody chose to show her these.
      expect(await ids(bea, `/items?view=archived&team=${MY_WORK}`)).toEqual([]);
      expect(await ids(bea, '/items?view=archived')).toEqual([beas.id]);
    },
  );
});

it('leaves a file archived out of a folder in its own space when the folder moves to another', async () => {
  const { folder } = await body<{ folder: { id: string } }>(
    await call('/folders', { method: 'POST', auth: ada.auth, body: { name: 'F', teamId: TEAM } }),
  );
  const item = await makeItem(ada.auth, { teamId: TEAM, folderId: folder.id });
  const live = await makeItem(ada.auth, { teamId: TEAM, folderId: folder.id });
  await archive(ada, item.id);
  expect(await status(ada, `/folders/${folder.id}`, 'PATCH', { teamId: null })).toBe(200);
  expect(rowOf(live.id).scope).toBe(`p:${ADA}`);
  expect(rowOf(item.id)).toMatchObject({ team_id: TEAM, scope: `a:t:${TEAM}`, folder_id: null });
  expect(await itemOf(await patch(bea, item.id, { folderId: null }))).toMatchObject({
    teamId: TEAM,
  });
});

it('keeps a guest’s: what was theirs alone is the account’s alone, the rest in its My Work’s Archive', async () => {
  const guest = await person('guest_g1', { guest: true });
  const old = await makeItem(guest.auth);
  const since = await makeItem(guest.auth);
  archivedBefore(old.id);
  await archive(guest, since.id);
  await call('/internal/merge', {
    method: 'POST',
    auth: 'merge-key',
    body: { guestId: 'guest_g1', userId: ADA },
  });
  expect(rowOf(old.id).scope).toBe(privateArchiveScope(ADA));
  expect(rowOf(since.id).scope).toBe(`a:p:${ADA}`);
  expect((await ids(ada, '/items?view=archived')).sort()).toEqual([old.id, since.id].sort());
  expect(await ids(ada, '/items?view=all')).toEqual([]);
});

it('walks the space’s own index for the list and the tab’s count, never the table', () => {
  const plan = ({ sql, args }: { sql: string; args: unknown[] }) =>
    (
      h.db.sql.prepare(`EXPLAIN QUERY PLAN ${sql}`).all(...(args as SQLInputValue[])) as {
        detail: string;
      }[]
    ).map((r) => r.detail);
  const me = { id: ADA, kind: 'account' as const, teams: [TEAM] };
  const listed = plan(buildListQuery(me, { view: 'archived', scopes: [`t:${TEAM}`], limit: 50 }));
  expect(listed.join('\n')).toMatch(/SEARCH i USING INDEX items_live \(scope=\?\)/);
  for (const app of [undefined, 'liveplanner'] as const) {
    const count = plan(buildArchivedCountQuery(archivesOf(ADA, [`p:${ADA}`]), app));
    expect(count.join('\n')).toContain(
      `SEARCH x USING INDEX items_live${app ? '_app (scope=? AND app=?)' : ' (scope=?)'}`,
    );
    expect(count.join('\n')).not.toMatch(/SCAN (x|items)\b/);
  }
});
