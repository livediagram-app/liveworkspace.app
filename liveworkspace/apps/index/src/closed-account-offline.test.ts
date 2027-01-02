// A closed account's Offline pointers (one-explorer-contracts.md "Closing an account", "Offline pointers"): every note of
// theirs goes with the rest of what the index holds, and nobody else's does.
import { offlinePointerKey, type App } from '@liveworkspace/index-client';
import { describe, expect, it, vi } from 'vitest';
import { budgetOf, continuePurges, LINGER_MS, purgePerson } from './account-purge';
import type { Env } from './env';
import { body, call, h, makeItem, person, useHarness } from './test-support';

useHarness();

const ADA = 'user_ada';
const BEA = 'user_bea';

// KV as the index uses it, its lists `page` keys at a time.
function fakeKv({ page = 1000 } = {}) {
  const held = new Map<string, string>();
  let down = false;
  const kv = {
    get: async (key: string) => held.get(key) ?? null,
    put: async (key: string, value: string) => void held.set(key, value),
    delete: async (key: string) => {
      if (down) throw new Error('KV is down');
      held.delete(key);
    },
    list: async ({ prefix, cursor }: { prefix: string; cursor?: string }) => {
      const names = [...held.keys()].filter((k) => k.startsWith(prefix)).sort();
      const rest = cursor ? names.filter((n) => n > cursor) : names;
      const keys = rest.slice(0, page).map((name) => ({ name }));
      return rest.length > page
        ? { keys, list_complete: false, cursor: keys.at(-1)!.name }
        : { keys, list_complete: true };
    },
  };
  return {
    kv: kv as unknown as KVNamespace,
    held,
    fail: (on: boolean) => {
      down = on;
    },
  };
}

const withKv = (kv: KVNamespace): Env => ({ ...h.db.env, OFFLINE_POINTERS: kv });
const close = (env: Env, payload: Record<string, unknown>) =>
  call('/internal/purge-person', { method: 'POST', auth: 'merge-key', env, body: payload });
const note = (held: Map<string, string>, owner: string, browser: string, app: App) =>
  held.set(offlinePointerKey(owner, browser, app), JSON.stringify({ v: 1, items: [] }));

describe('closing an account with Offline files', () => {
  it("deletes its note in every browser and app at once, and nobody else's", async () => {
    const { kv, held } = fakeKv({ page: 2 });
    const env = withKv(kv);
    for (const browser of ['s1', 's2'])
      for (const app of ['livediagram', 'liveplanner', 'livedocuments'] as const)
        note(held, ADA, browser, app);
    note(held, BEA, 's3', 'livediagram');
    // An id that only starts the same.
    note(held, `${ADA}2`, 's4', 'livediagram');
    note(held, 'guest_g1', 'guest_g1', 'livediagram');
    const res = await close(env, { personId: ADA, teamIds: [] });
    expect(await body(res)).toMatchObject({ done: true });
    expect([...held.keys()].sort()).toEqual(
      [`${ADA}2:s4:livediagram`, `${BEA}:s3:livediagram`, 'guest_g1:guest_g1:livediagram'].sort(),
    );
  });

  it("leaves the note of someone it shared a space with, and that person's files there", async () => {
    const { kv, held } = fakeKv();
    const env = withKv(kv);
    const bea = await person(BEA, { teams: [{ id: 'T' }] });
    const shared = await makeItem(bea.auth, { teamId: 'T' });
    note(held, ADA, 's1', 'liveplanner');
    note(held, BEA, 's3', 'liveplanner');
    await close(env, { personId: ADA, teamIds: [] });
    expect([...held.keys()]).toEqual([`${BEA}:s3:liveplanner`]);
    expect(h.db.sql.prepare('SELECT owner_id FROM items WHERE id = ?').get(shared.id)).toEqual({
      owner_id: BEA,
    });
  });

  it('is safe to run again, and takes one an open tab sent after the account closed', async () => {
    const { kv, held } = fakeKv();
    const env = withKv(kv);
    note(held, ADA, 's1', 'livediagram');
    await close(env, { personId: ADA, teamIds: [] });
    expect(await body(await close(env, { personId: ADA, teamIds: [] }))).toMatchObject({
      done: true,
    });
    note(held, ADA, 's1', 'livediagram');
    note(held, BEA, 's3', 'livediagram');
    await continuePurges(env, Date.now() + LINGER_MS / 2);
    expect([...held.keys()]).toEqual([`${BEA}:s3:livediagram`]);
  });

  it('deletes the rest when the note can’t be reached, and tries the note again', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { kv, held, fail } = fakeKv();
    const env = withKv(kv);
    const ada = await person(ADA);
    await makeItem(ada.auth);
    note(held, ADA, 's1', 'livediagram');
    fail(true);
    const res = await close(env, { personId: ADA, teamIds: [] });
    expect(res.status).toBe(200);
    expect(await body(res)).toMatchObject({ done: false, items: 1 });
    fail(false);
    await continuePurges(env, Date.now() + 1);
    expect([...held.keys()]).toEqual([]);
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  it('stops at its budget, for the next run to finish, and needs no KV at all', async () => {
    const { kv, held } = fakeKv();
    for (let n = 0; n < 40; n++) note(held, ADA, `s${n}`, 'livediagram');
    const first = await purgePerson(withKv(kv), ADA, [], budgetOf({ ms: 5_000, calls: 20 }));
    expect(first.done).toBe(false);
    expect(held.size).toBeGreaterThan(0);
    expect(held.size).toBeLessThan(40);
    const then = await purgePerson(withKv(kv), ADA, [], budgetOf({ ms: 5_000, calls: 300 }));
    expect(then.done).toBe(true);
    expect(held.size).toBe(0);
    const without = { ...h.db.env, OFFLINE_POINTERS: undefined };
    expect((await purgePerson(without, ADA, [], budgetOf({ ms: 5_000, calls: 300 }))).done).toBe(
      true,
    );
  });
});
