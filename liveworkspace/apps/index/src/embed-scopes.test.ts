// `POST /app/items/:id/embed-scopes`: which items stand in the calling app's item's own scope, for a published
// knowledgebase's embeds (one-explorer-contracts.md, live-embeds.md "Snapshots"). A host is liveplanner's here, the
// app the harness holds a key for; the targets are any app's.
import { ITEM_SCOPES_MAX } from '@liveworkspace/index-client';
import { describe, expect, it } from 'vitest';
import { body, call, makeItem, person, useHarness } from './test-support';

useHarness();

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

const idsOf = async (res: Response) => ((await body<{ ids: string[] }>(res)).ids ?? []).sort();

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
    expect(await idsOf(res)).toEqual([diagram.id, design.id].sort());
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

  it('leaves out an item in the Trash', async () => {
    const ada = await person('user_a');
    const host = await makeItem(ada.auth);
    const binned = await makeItem(ada.auth, { app: 'livediagram' });
    await call(`/items/${binned.id}`, { method: 'DELETE', auth: ada.auth });
    expect(await idsOf(await ask(host.id, { ids: [binned.id] }))).toEqual([]);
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
