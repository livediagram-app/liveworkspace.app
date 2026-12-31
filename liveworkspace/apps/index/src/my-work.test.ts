// Who reaches someone's My Work (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "A shared My Work"), by
// every door: Ada owns it; Bea was added to it; Cy was never in it, or was and has been removed, which to the index is
// the same (their token no longer names it, and accounts says no). Nothing a person keeps outside it is ever shared.
import { beforeEach, describe, expect, it } from 'vitest';
import { body, call, h, makeItem, person, settle, useHarness } from './test-support';

useHarness();

const ADA = 'user_ada';
const MY_WORK = `my_${ADA}`;
const TEAM = 'team_design';

type Who = Awaited<ReturnType<typeof person>>;
let ada: Who;
let bea: Who;
let cy: Who;

beforeEach(async () => {
  ada = await person(ADA, { teams: [{ id: TEAM }] });
  bea = await person('user_bea', { teams: [{ id: MY_WORK, name: 'Ada’s My Work' }, { id: TEAM }] });
  cy = await person('user_cy', { teams: [{ id: TEAM }] });
  // Accounts, asked about somebody whose token names no such space.
  accountsSays({});
});

function accountsSays(teams: Record<string, string[]>) {
  h.appAnswer = (c) => {
    if (!c.url.endsWith('/api/account/index/teams')) return new Response(null, { status: 200 });
    const { userId } = c.body as { userId: string };
    return Response.json({
      teams: (teams[userId] ?? []).map((id) => ({ id, name: id, role: 'member' })),
    });
  };
}

const asked = () => h.appCalls.filter((c) => c.url.endsWith('/index/teams')).length;
const rowOf = (id: string) =>
  h.db.sql.prepare('SELECT owner_id, team_id, scope, folder_id FROM items WHERE id = ?').get(id);
const HERS = { owner_id: ADA, team_id: null, scope: `p:${ADA}` };

const status = async (who: Who, path: string, method = 'GET', sent?: unknown) =>
  (await call(path, { auth: who.auth, method, ...(sent === undefined ? {} : { body: sent }) }))
    .status;
const listed = async (who: Who, path: string) => {
  const res = await call(path, { auth: who.auth });
  expect(res.status).toBe(200);
  return (await body<{ items: { id: string; teamId: string | null }[] }>(res)).items;
};

/** Every door to one item, as `who`: what each answers. */
async function doors(who: Who, id: string) {
  return {
    read: await status(who, `/items/${id}`),
    grant: await status(who, `/items/${id}/grant`, 'POST', {}),
    history: await status(who, `/items/${id}/history`),
    links: await status(who, `/items/${id}/share`),
    rename: await status(who, `/items/${id}`, 'PATCH', { title: 'Renamed' }),
    copy: await status(who, `/items/${id}/copy`, 'POST', {}),
    share: await status(who, `/items/${id}/share`, 'POST', { level: 'view' }),
    trash: await status(who, `/items/${id}`, 'DELETE'),
    restore: await status(who, `/items/${id}/restore`, 'POST'),
  };
}

describe('an item in someone’s My Work', () => {
  it('opens and is edited by whoever was added, as a team’s is, by every door', async () => {
    const item = await makeItem(ada.auth, { title: 'Before anyone' });
    const mine = await doors(ada, item.id);
    expect(await doors(bea, item.id)).toEqual(mine);
    expect(Object.values(mine).every((s) => s < 300)).toBe(true);
  });

  it('is not there for anyone else, by any door', async () => {
    const item = await makeItem(ada.auth);
    const answers = await doors(cy, item.id);
    expect([...new Set(Object.values(answers))]).toEqual([404]);
    expect(await listed(cy, '/items')).toEqual([]);
    expect(await listed(cy, '/items?view=search&q=Untitled')).toEqual([]);
    for (const path of [`/items?team=${MY_WORK}`, `/folders?team=${MY_WORK}`])
      expect(await status(cy, path), path).toBe(403);
    for (const path of [`/space-dash?team=${MY_WORK}`]) expect(await status(cy, path)).toBe(404);
    expect(await status(cy, `/trash?team=${MY_WORK}`)).toBe(403);
    expect(await status(cy, `/trash?team=${MY_WORK}`, 'DELETE')).toBe(403);
    expect(await status(cy, '/items', 'POST', { app: 'liveplanner', teamId: MY_WORK })).toBe(403);
    expect(await status(cy, '/folders', 'POST', { name: 'In', teamId: MY_WORK })).toBe(403);
  });

  it('is private to its owner until someone is added, whatever another space they share', async () => {
    const item = await makeItem(ada.auth);
    // Bea with no claim to it: what every teammate of Ada's is before the warning is accepted.
    const before = await person('user_bea', { teams: [{ id: TEAM }] });
    expect([...new Set(Object.values(await doors(before, item.id)))]).toEqual([404]);
  });

  it('is found by the people in it wherever a team’s is, named as Ada’s, and by Ada as her own', async () => {
    const item = await makeItem(ada.auth, { title: 'Roadmap' });
    for (const path of [
      '/items',
      `/items?team=${MY_WORK}`,
      `/items?space=team:${MY_WORK}`,
      '/items?view=search&q=roadmap',
    ])
      expect(await listed(bea, path), path).toMatchObject([{ id: item.id, teamId: MY_WORK }]);
    // Never as Bea's own work.
    expect(await listed(bea, '/items?team=personal')).toEqual([]);
    expect(await listed(bea, '/items?view=shared')).toEqual([]);
    expect(await listed(ada, '/items')).toMatchObject([{ id: item.id, teamId: null }]);
    expect(await listed(ada, `/items?team=${MY_WORK}`)).toMatchObject([{ teamId: null }]);
    const looked = await call('/items/lookup', {
      method: 'POST',
      auth: bea.auth,
      body: { ids: [item.id] },
    });
    expect((await body<{ items: unknown[] }>(looked)).items).toMatchObject([{ teamId: MY_WORK }]);
    expect(await status(bea, `/space-dash?team=${MY_WORK}`)).toBe(200);
  });

  it('leaves out what Ada archived before each space had an Archive, and her other teams’ work', async () => {
    const kept = await makeItem(ada.auth);
    // As that archive left it (blueprints/archive.md "Which Archive"): hers alone.
    h.db.sql
      .prepare('UPDATE items SET archived_at = 1, scope = ? WHERE id = ?')
      .run(`a:${ADA}`, kept.id);
    expect([...new Set(Object.values(await doors(bea, kept.id)))]).toEqual([404]);
    expect(await listed(bea, `/items?team=${MY_WORK}`)).toEqual([]);
    expect(await listed(bea, '/items?view=search')).toEqual([]);
    expect(await listed(bea, '/items?view=archived')).toEqual([]);
    // And once archived it goes to the Trash of nobody but her.
    await call(`/items/${kept.id}`, { method: 'DELETE', auth: ada.auth });
    expect(await listed(bea, '/items?view=trash')).toEqual([]);
    expect(await status(bea, `/trash?team=${MY_WORK}`, 'DELETE')).toBe(200);
    expect(rowOf(kept.id)).toBeTruthy();

    const other = await person(ADA, { teams: [{ id: 'team_private' }] });
    const elsewhere = await makeItem(other.auth, { teamId: 'team_private' });
    expect(await status(bea, `/items/${elsewhere.id}`)).toBe(404);
  });

  it('is archived by anyone in it', async () => {
    const item = await makeItem(ada.auth);
    expect(await status(cy, `/items/${item.id}/archive`, 'POST')).toBe(404);
    expect(await status(bea, `/items/${item.id}/archive`, 'POST')).toBe(200);
  });

  it('is usable the moment someone is added, though their token doesn’t say so yet', async () => {
    const item = await makeItem(ada.auth);
    accountsSays({ user_cy: [MY_WORK] });
    expect(await status(cy, `/items/${item.id}`)).toBe(200);
    expect(await status(cy, `/items?team=${MY_WORK}`)).toBe(200);
    expect(asked()).toBe(1);
  });

  it('asks accounts nothing for its owner, or for a visitor with a link', async () => {
    const item = await makeItem(ada.auth);
    const made = await call(`/items/${item.id}/share`, {
      method: 'POST',
      auth: ada.auth,
      body: { level: 'view' },
    });
    const { link } = await body<{ link: { code: string } }>(made);
    h.appCalls = [];
    expect(await status(ada, `/items/${item.id}`)).toBe(200);
    const visit = await call(`/items/${item.id}`, {
      auth: cy.auth,
      headers: { 'X-Share-Code': link.code },
    });
    expect(visit.status).toBe(200);
    // Told nothing of the space it is in.
    expect(await body(visit)).toMatchObject({ item: { teamId: null, access: 'view' } });
    expect(asked()).toBe(0);
  });
});

describe('making and moving things in someone’s My Work', () => {
  it('makes them Ada’s, so they stay when Bea goes, and says who made them', async () => {
    const res = await call('/items', {
      method: 'POST',
      auth: bea.auth,
      body: { app: 'liveplanner', teamId: MY_WORK, title: 'Bea made this' },
    });
    expect(res.status).toBe(201);
    const { item, grant } = await body<{ item: { id: string; teamId: string }; grant: unknown }>(
      res,
    );
    expect(item.teamId).toBe(MY_WORK);
    expect(grant).toBeTruthy();
    expect(rowOf(item.id)).toMatchObject(HERS);
    expect(
      h.db.sql
        .prepare("SELECT actor_id FROM events WHERE item_id = ? AND type = 'created'")
        .get(item.id),
    ).toEqual({ actor_id: 'user_bea' });
    const gone = await person('user_bea', { teams: [] });
    expect(await status(gone, `/items/${item.id}`)).toBe(404);
    expect(await status(ada, `/items/${item.id}`)).toBe(200);
  });

  it('copies in place as Ada’s', async () => {
    const item = await makeItem(ada.auth);
    const copy = await body<{ item: { id: string; teamId: string } }>(
      await call(`/items/${item.id}/copy`, { method: 'POST', auth: bea.auth, body: {} }),
    );
    expect(copy.item.teamId).toBe(MY_WORK);
    expect(rowOf(copy.item.id)).toMatchObject(HERS);
  });

  it('moves in and out as a team’s do, each place’s owner owning what lands there', async () => {
    // A move asks accounts who is in each space now (item-moves.ts), so it says so.
    accountsSays({ user_bea: [MY_WORK, TEAM] });
    const item = await makeItem(bea.auth, { title: 'Bea’s own' });
    const move = async (who: Who, teamId: string | null) => {
      const res = await call(`/items/${item.id}`, {
        method: 'PATCH',
        auth: who.auth,
        body: { teamId },
      });
      return { status: res.status, ...(await body<{ item?: { teamId: string | null } }>(res)) };
    };
    expect(await move(bea, MY_WORK)).toMatchObject({ status: 200, item: { teamId: MY_WORK } });
    expect(rowOf(item.id)).toMatchObject(HERS);
    // Named where it already is: nothing moves.
    expect(await move(bea, MY_WORK)).toMatchObject({ status: 200, item: { teamId: MY_WORK } });
    expect(await move(ada, MY_WORK)).toMatchObject({ status: 200, item: { teamId: null } });
    expect(rowOf(item.id)).toMatchObject(HERS);
    // Out to a team both are in, by Bea: the team's, made hers there.
    expect(await move(bea, TEAM)).toMatchObject({ status: 200, item: { teamId: TEAM } });
    expect(rowOf(item.id)).toMatchObject({
      owner_id: 'user_bea',
      team_id: TEAM,
      scope: `t:${TEAM}`,
    });
    expect(await move(bea, MY_WORK)).toMatchObject({ status: 200 });
    // And out to Bea's own My Work.
    expect(await move(bea, null)).toMatchObject({ status: 200, item: { teamId: null } });
    expect(rowOf(item.id)).toMatchObject({
      owner_id: 'user_bea',
      team_id: null,
      scope: 'p:user_bea',
    });
    // Someone not in it can move nothing there.
    const cys = await makeItem(cy.auth);
    expect(await status(cy, `/items/${cys.id}`, 'PATCH', { teamId: MY_WORK })).toBe(403);
  });

  it('shares its folders, and only its own', async () => {
    const made = await call('/folders', {
      method: 'POST',
      auth: ada.auth,
      body: { name: 'Plans' },
    });
    const { folder } = await body<{ folder: { id: string } }>(made);
    const list = await body<{ folders: unknown[] }>(
      await call(`/folders?team=${MY_WORK}`, { auth: bea.auth }),
    );
    expect(list.folders).toMatchObject([{ id: folder.id, teamId: MY_WORK }]);
    const within = await call('/folders', {
      method: 'POST',
      auth: bea.auth,
      body: { name: 'Bea’s', parentId: folder.id, teamId: MY_WORK },
    });
    expect(within.status).toBe(201);
    expect(
      h.db.sql.prepare("SELECT owner_id, team_id, scope FROM folders WHERE name = 'Bea’s'").get(),
    ).toEqual(HERS);
    const item = await makeItem(bea.auth, { teamId: MY_WORK, folderId: folder.id });
    expect(rowOf(item.id)).toMatchObject({ ...HERS, folder_id: folder.id });
    expect(await status(cy, `/folders/${folder.id}`, 'PATCH', { name: 'Mine' })).toBe(404);
    expect(await status(cy, `/folders/${folder.id}`, 'DELETE')).toBe(404);
    expect(await status(bea, `/folders/${folder.id}`, 'PATCH', { name: 'Ours' })).toBe(200);
    // Bea's own item can't be filed in it without moving there.
    const own = await makeItem(bea.auth);
    expect(await status(bea, `/items/${own.id}`, 'PATCH', { folderId: folder.id })).toBe(404);
  });

  it('puts an item a member takes offline in the Trash, never away for good', async () => {
    const item = await makeItem(ada.auth);
    expect(await status(bea, `/items/${item.id}?permanent=true&reason=offline`, 'DELETE')).toBe(
      204,
    );
    await settle();
    expect(rowOf(item.id)).toMatchObject(HERS);
    expect(await listed(bea, `/items?view=trash&team=${MY_WORK}`)).toMatchObject([
      { id: item.id, teamId: MY_WORK },
    ]);
  });
});
