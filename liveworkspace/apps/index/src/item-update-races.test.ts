// A PATCH that another change lands inside (item-routes.ts updateItem): the index reads the item, then writes. A
// rename never puts an item back where it was read, a move never puts its old name back, and a move of an item
// archived or moved in between is decided again on where it now is.
import type { Item } from '@liveworkspace/index-client';
import { describe, expect, it } from 'vitest';
import { body, call, h, makeItem, person, useHarness } from './test-support';

useHarness();

// The index with `between` run once, just before its first write in a batch: after the request read the item.
function racing(between: () => Promise<unknown>) {
  const db = h.db.env.INDEX_DB;
  let ran = false;
  const wrapped = new Proxy(db, {
    get(target, key) {
      if (key !== 'batch') {
        const value = Reflect.get(target, key) as unknown;
        return typeof value === 'function' ? value.bind(target) : value;
      }
      return async (statements: D1PreparedStatement[]) => {
        if (!ran) {
          ran = true;
          await between();
        }
        return db.batch(statements);
      };
    },
  });
  return { ...h.db.env, INDEX_DB: wrapped };
}

const patch = (auth: string, id: string, patchBody: unknown, env?: ReturnType<typeof racing>) =>
  call(`/items/${id}`, { method: 'PATCH', auth, body: patchBody, ...(env ? { env } : {}) });
const row = (id: string) =>
  h.db.sql
    .prepare(
      'SELECT title, owner_id, team_id, scope, folder_id, archived_at FROM items WHERE id = ?',
    )
    .get(id) as Record<string, unknown>;
const moves = (id: string) =>
  (
    h.db.sql
      .prepare("SELECT COUNT(*) AS n FROM events WHERE item_id = ? AND type = 'moved'")
      .get(id) as { n: number }
  ).n;

async function teamItem() {
  const ada = await person('user_a', { teams: [{ id: 'team1' }] });
  const bo = await person('user_b', { teams: [{ id: 'team1' }] });
  const item = await makeItem(ada.auth, { title: 'Plan', teamId: 'team1' });
  return { ada, bo, item };
}

describe('a rename while the item is moved', () => {
  it('leaves an item just archived in its team’s Archive', async () => {
    const { ada, bo, item } = await teamItem();
    const env = racing(() => call(`/items/${item.id}/archive`, { method: 'POST', auth: ada.auth }));
    const res = await patch(bo.auth, item.id, { title: 'New name' }, env);
    expect(res.status).toBe(200);
    expect(row(item.id)).toMatchObject({
      title: 'New name',
      team_id: 'team1',
      scope: 'a:t:team1',
      archived_at: expect.any(Number),
    });
  });

  it('leaves an item just taken out of its team with its owner', async () => {
    const { ada, bo, item } = await teamItem();
    const env = racing(() => patch(ada.auth, item.id, { teamId: null }));
    await patch(bo.auth, item.id, { title: 'New name' }, env);
    expect(row(item.id)).toMatchObject({ title: 'New name', team_id: null, scope: 'p:user_a' });
  });
});

describe('a move while the item is changed', () => {
  it('keeps a name just given', async () => {
    const { ada, bo, item } = await teamItem();
    const env = racing(() => patch(bo.auth, item.id, { title: 'New name' }));
    const res = await patch(ada.auth, item.id, { teamId: null }, env);
    expect((await body<{ item: Item }>(res)).item.title).toBe('New name');
    expect(row(item.id)).toMatchObject({ title: 'New name', scope: 'p:user_a' });
  });

  it('refuses a move of an item somebody archived meanwhile, never taking it for bringing it back', async () => {
    const { ada, bo, item } = await teamItem();
    const env = racing(() => call(`/items/${item.id}/archive`, { method: 'POST', auth: ada.auth }));
    const before = moves(item.id);
    const res = await patch(bo.auth, item.id, { teamId: null }, env);
    expect(res.status).toBe(409);
    expect(await body(res)).toEqual({ error: 'archived' });
    expect(row(item.id)).toMatchObject({ owner_id: 'user_a', scope: 'a:t:team1' });
    // The archive's move, and none for the one refused.
    expect(moves(item.id)).toBe(before + 1);
  });
});
