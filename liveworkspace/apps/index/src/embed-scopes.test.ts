// `POST /app/items/:id/embed-scopes` and `POST /internal/embed-items`: which items stand in a host item's own scope,
// for a published knowledgebase's embeds (one-explorer-contracts.md, live-embeds.md "Snapshots"). A host is
// liveplanner's here, the app the harness holds a key for; the targets are any app's.
import { ITEM_SCOPES_MAX } from '@liveworkspace/index-client';
import { describe, expect, it } from 'vitest';
import { body, call, h, makeItem, person, useHarness } from './test-support';

useHarness({ INDEX_KEY_MEDIA: 'media-key' });

const ask = (
  host: string,
  payload: unknown,
  key = 'lp-key',
  app = 'liveplanner',
  method = 'POST',
) =>
  call(`/app/items/${host}/embed-scopes`, {
    method,
    auth: key,
    headers: { 'X-Index-App': app },
    body: payload,
  });

const itemsOf = async (res: Response) =>
  (await body<{ items: { id: string; updatedAt: number }[] }>(res)).items ?? [];
const idsOf = async (res: Response) => (await itemsOf(res)).map((item) => item.id).sort();

describe('POST /app/items/:id/embed-scopes', () => {
  it("answers a personal host's own personal items, of any app, and nobody else's", async () => {
    const ada = await person('user_a', { teams: [{ id: 'team1' }] });
    const bo = await person('user_b');
    const host = await makeItem(ada.auth);
    const diagram = await makeItem(ada.auth, { app: 'livediagram' });
    const design = await makeItem(ada.auth, { app: 'livedesign' });
    const teams = await makeItem(ada.auth, { app: 'livediagram', teamId: 'team1' });
    const bos = await makeItem(bo.auth, { app: 'livediagram' });
    const res = await ask(host.id, {
      ids: [diagram.id, design.id, teams.id, bos.id, host.id, 'missing0000', diagram.id],
    });
    expect(res.status).toBe(200);
    const items = await itemsOf(res);
    expect(items.map((item) => item.id).sort()).toEqual([diagram.id, design.id].sort());
    // Each with its last change, which a published picture of it is fresh for.
    expect(items.find((item) => item.id === diagram.id)?.updatedAt).toBe(diagram.updatedAt);
  });

  it("answers a team host's team items, whoever made them, and none of a member's personal ones", async () => {
    const ada = await person('user_a', { teams: [{ id: 'team1' }, { id: 'team2' }] });
    const bo = await person('user_b', { teams: [{ id: 'team1' }] });
    const host = await makeItem(ada.auth, { teamId: 'team1' });
    const bosTeam = await makeItem(bo.auth, { app: 'livediagram', teamId: 'team1' });
    const adasOwn = await makeItem(ada.auth, { app: 'livediagram' });
    const otherTeam = await makeItem(ada.auth, { app: 'livediagram', teamId: 'team2' });
    const res = await ask(host.id, { ids: [bosTeam.id, adasOwn.id, otherTeam.id] });
    expect(await idsOf(res)).toEqual([bosTeam.id]);
  });

  it('takes both forms of one own space as one, as a put back that leaves some behind has them', async () => {
    const space = { id: 'my_user_a', name: 'Ada’s Space' };
    const ada = await person('user_a', { teams: [{ ...space, own: true }] });
    const bo = await person('user_b', { teams: [space] });
    const old = await makeItem(ada.auth);
    h.db.sql.exec(
      `INSERT INTO own_spaces (person_id, space_id, converted_at) VALUES ('user_a', 'my_user_a', 1)`,
    );
    const since = await makeItem(ada.auth);
    const bos = await makeItem(bo.auth, { teamId: space.id });
    const bosOwn = await makeItem(bo.auth);
    const ids = [old.id, since.id, bos.id, bosOwn.id];
    expect(await idsOf(await ask(old.id, { ids }))).toEqual([since.id, bos.id].sort());
    expect(await idsOf(await ask(since.id, { ids }))).toEqual([old.id, bos.id].sort());
  });

  it('leaves out an item in the Trash', async () => {
    const ada = await person('user_a');
    const host = await makeItem(ada.auth);
    const binned = await makeItem(ada.auth, { app: 'livediagram' });
    await call(`/items/${binned.id}`, { method: 'DELETE', auth: ada.auth });
    expect(await idsOf(await ask(host.id, { ids: [binned.id] }))).toEqual([]);
  });

  it('leaves out an archived item, its own or one that was a team’s, at both doors', async () => {
    const ada = await person('user_a', { teams: [{ id: 'team1' }] });
    const host = await makeItem(ada.auth);
    const own = await makeItem(ada.auth, { app: 'livediagram' });
    // A team's item Ada made: archiving it drops its team and keeps her as owner.
    const teams = await makeItem(ada.auth, { app: 'livediagram', teamId: 'team1' });
    for (const item of [own, teams]) {
      const res = await call(`/items/${item.id}/archive`, { method: 'POST', auth: ada.auth });
      expect(res.status).toBe(200);
    }
    expect(await idsOf(await ask(host.id, { ids: [own.id, teams.id] }))).toEqual([]);
    for (const item of [own, teams]) {
      const res = await call('/internal/embed-items', {
        method: 'POST',
        auth: 'media-key',
        body: { app: 'liveplanner', host: host.id, id: item.id },
      });
      expect(res.status).toBe(404);
    }
  });

  it("refuses another app's host, an unknown host, a malformed ask, another method and a wrong key", async () => {
    const ada = await person('user_a');
    const diagramHost = await makeItem(ada.auth, { app: 'livediagram' });
    const host = await makeItem(ada.auth);
    expect((await ask(diagramHost.id, { ids: [host.id] })).status).toBe(403);
    expect((await ask('missing0000', { ids: [host.id] })).status).toBe(404);
    expect((await ask(host.id, { ids: [] })).status).toBe(400);
    expect((await ask(host.id, { ids: 'x' })).status).toBe(400);
    expect((await ask(host.id, { ids: [42] })).status).toBe(400);
    const many = Array.from(
      { length: ITEM_SCOPES_MAX + 1 },
      (_, i) => `item${String(i).padStart(8, '0')}`,
    );
    expect((await ask(host.id, { ids: many })).status).toBe(400);
    expect((await ask(host.id, { ids: [host.id] }, 'lp-key', 'liveplanner', 'PUT')).status).toBe(
      404,
    );
    expect((await ask(host.id, { ids: [host.id] }, 'wrong-key')).status).toBe(401);
  });
});

const askItem = (payload: unknown, key = 'media-key', method = 'POST') =>
  call('/internal/embed-items', { method, auth: key, body: payload });

describe('POST /internal/embed-items', () => {
  it("answers one item in the host's scope, for the media service, and nothing about one outside it", async () => {
    const ada = await person('user_a');
    const bo = await person('user_b');
    const host = await makeItem(ada.auth);
    const diagram = await makeItem(ada.auth, { app: 'livediagram', title: 'Context' });
    const bos = await makeItem(bo.auth, { app: 'livediagram' });
    const res = await askItem({ app: 'liveplanner', host: host.id, id: diagram.id });
    expect(res.status).toBe(200);
    expect(await body(res)).toEqual({
      item: {
        id: diagram.id,
        app: 'livediagram',
        title: 'Context',
        updatedAt: diagram.updatedAt,
        empty: false,
      },
    });
    expect((await askItem({ app: 'liveplanner', host: host.id, id: bos.id })).status).toBe(404);
    // The host named as another app's is not the host.
    expect((await askItem({ app: 'livediagram', host: host.id, id: diagram.id })).status).toBe(404);
    expect(
      (await askItem({ app: 'liveplanner', host: 'missing0000', id: diagram.id })).status,
    ).toBe(404);
  });

  it('refuses another key, a malformed ask and another method', async () => {
    const ada = await person('user_a');
    const host = await makeItem(ada.auth);
    const diagram = await makeItem(ada.auth, { app: 'livediagram' });
    const ok = { app: 'liveplanner', host: host.id, id: diagram.id };
    expect((await askItem(ok, 'lp-key')).status).toBe(401);
    expect((await askItem({ ...ok, app: 'nope' })).status).toBe(400);
    expect((await askItem({ ...ok, id: 42 })).status).toBe(400);
    expect((await askItem(ok, 'media-key', 'PUT')).status).toBe(404);
  });
});
