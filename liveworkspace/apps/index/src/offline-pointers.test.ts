// Offline pointers over HTTP (offline-pointers.ts; one-explorer-contracts.md "Offline pointers"): the owner and the
// browser from the token whatever the body says, the whole entry replaced and its 45 days started again on each write,
// an empty list deleting it, the limits, this browser's read by key and another browser's listed and marked.
import {
  OFFLINE_POINTERS_MAX,
  OFFLINE_POINTERS_TTL_SECONDS,
  type ListedOfflinePointer,
} from '@liveworkspace/index-client';
import { describe, expect, it } from 'vitest';
import type { Env } from './env';
import { OFFLINE_POINTERS_OTHERS_MAX } from './config';
import { body, call, h, person, useHarness } from './test-support';

useHarness();

type Put = { key: string; value: string; options: KVNamespacePutOptions | undefined };

// A stand-in for the KV namespace: what it holds, every write, and how many reads it answered.
function fakeKv() {
  const held = new Map<string, { value: string; metadata: unknown }>();
  const puts: Put[] = [];
  let lists = 0;
  const kv = {
    get: async (key: string, type?: string) => {
      const v = held.get(key)?.value ?? null;
      return v === null || type !== 'json' ? v : JSON.parse(v);
    },
    put: async (key: string, value: string, options?: KVNamespacePutOptions) => {
      puts.push({ key, value, options });
      held.set(key, { value, metadata: options?.metadata ?? null });
    },
    delete: async (key: string) => {
      held.delete(key);
    },
    list: async ({ prefix }: { prefix: string }) => {
      lists += 1;
      return {
        keys: [...held.entries()]
          .filter(([k]) => k.startsWith(prefix))
          .map(([name, { metadata }]) => ({ name, metadata })),
        list_complete: true,
      };
    },
  };
  return { kv: kv as unknown as KVNamespace, held, puts, lists: () => lists };
}

const withKv = (kv: KVNamespace, extra: Partial<Env> = {}): Env => ({
  ...h.db.env,
  OFFLINE_POINTERS: kv,
  ...extra,
});

const item = (id: string, updatedAt = 1, title = `T ${id}`) => ({ id, title, updatedAt });

const put = (auth: string, env: Env, app: string, items: unknown) =>
  call(`/offline-pointers/${app}`, { method: 'PUT', auth, env, body: { items } });

const list = async (auth: string, env: Env) =>
  (await body<{ items: ListedOfflinePointer[] }>(await call('/offline-pointers', { auth, env })))
    .items;

describe('offline pointers', () => {
  it('keeps a guest’s list under the guest, as this browser, for 45 days from each write', async () => {
    const { kv, held, puts } = fakeKv();
    const env = withKv(kv);
    const guest = await person('guest_g1', { guest: true });
    // The body can't name anyone else.
    const res = await call('/offline-pointers/livediagram', {
      method: 'PUT',
      auth: guest.auth,
      env,
      body: { items: [item('a', 3)], owner: 'user_x', browser: 'b' },
    });
    expect(res.status).toBe(204);
    expect([...held.keys()]).toEqual(['guest_g1:guest_g1:livediagram']);
    expect(puts[0]!.options).toMatchObject({ expirationTtl: OFFLINE_POINTERS_TTL_SECONDS });
    expect(JSON.parse(puts[0]!.value)).toEqual({
      v: 1,
      items: [{ id: 'a', app: 'livediagram', kind: 'canvas', title: 'T a', updatedAt: 3 }],
    });
    // Written again: replaced whole, and its 45 days start again.
    await put(guest.auth, env, 'livediagram', [item('b', 4)]);
    expect(puts).toHaveLength(2);
    expect(puts[1]!.options).toMatchObject({ expirationTtl: OFFLINE_POINTERS_TTL_SECONDS });
    expect(await list(guest.auth, env)).toEqual([
      { id: 'b', app: 'livediagram', kind: 'canvas', title: 'T b', updatedAt: 4, here: true },
    ]);
  });

  it('deletes the entry for an empty list', async () => {
    const { kv, held } = fakeKv();
    const env = withKv(kv);
    const guest = await person('guest_g2', { guest: true });
    await put(guest.auth, env, 'liveplanner', [item('a')]);
    expect(held.size).toBe(1);
    expect((await put(guest.auth, env, 'liveplanner', [])).status).toBe(204);
    expect(held.size).toBe(0);
    expect(await list(guest.auth, env)).toEqual([]);
  });

  it('lists every app’s for this browser, newest change first, and another browser’s marked', async () => {
    const { kv } = fakeKv();
    const env = withKv(kv);
    const here = await person('user_o1', { sid: 'sess_here' });
    const there = await person('user_o1', { sid: 'sess_there' });
    await put(here.auth, env, 'livediagram', [item('d1', 10)]);
    await put(here.auth, env, 'liveknowledge', [item('k1', 30)]);
    // Another browser's, with one id this browser also holds: shown once, as this browser's.
    await put(there.auth, env, 'livediagram', [item('t1', 20), item('d1', 40)]);
    // Someone else's never shows.
    const other = await person('user_o2', { sid: 'sess_o2' });
    await put(other.auth, env, 'livediagram', [item('x1', 50)]);
    expect((await list(here.auth, env)).map((i) => [i.id, i.app, i.here])).toEqual([
      ['k1', 'liveknowledge', true],
      ['t1', 'livediagram', false],
      ['d1', 'livediagram', true],
    ]);
    expect((await list(there.auth, env)).map((i) => [i.id, i.here])).toEqual([
      ['d1', true],
      ['k1', false],
      ['t1', true],
    ]);
  });

  it('takes only the newest of the other browsers’ entries, and lists none for a guest', async () => {
    const { kv, held, lists } = fakeKv();
    const env = withKv(kv);
    for (let n = 0; n < OFFLINE_POINTERS_OTHERS_MAX + 2; n += 1) {
      held.set(`user_o3:sess_${n}:livediagram`, {
        value: JSON.stringify({
          v: 1,
          items: [{ id: `i${n}`, app: 'livediagram', kind: 'canvas', title: '', updatedAt: n }],
        }),
        metadata: n < 2 ? null : { at: n },
      });
    }
    // One that doesn't parse, and one with no items: none.
    held.set('user_o3:sess_bad:liveplanner', { value: '{', metadata: { at: 1000 } });
    held.set('user_o3:sess_none:liveplanner', { value: '{}', metadata: { at: 999 } });
    const me = await person('user_o3', { sid: 'sess_me' });
    const ids = (await list(me.auth, env)).map((i) => i.id);
    expect(ids).toHaveLength(OFFLINE_POINTERS_OTHERS_MAX - 2);
    expect(ids).not.toContain('i0');
    expect(ids).not.toContain('i1');
    const guest = await person('guest_g3', { guest: true });
    const before = lists();
    await list(guest.auth, env);
    expect(lists()).toBe(before);
  });

  it('refuses no browser, an unknown app, a bad list and a wrong method', async () => {
    const { kv, held } = fakeKv();
    const env = withKv(kv);
    // An access token with no session names no browser.
    const nobody = await person('user_n1');
    expect((await put(nobody.auth, env, 'livediagram', [item('a')])).status).toBe(403);
    expect((await call('/offline-pointers', { auth: nobody.auth, env })).status).toBe(403);
    expect((await call('/offline-pointers', { env })).status).toBe(401);
    const guest = await person('guest_g4', { guest: true });
    expect((await put(guest.auth, env, 'notanapp', [item('a')])).status).toBe(404);
    const many = Array.from({ length: OFFLINE_POINTERS_MAX + 1 }, (_, n) => item(`i${n}`));
    const tooMany = await put(guest.auth, env, 'livediagram', many);
    expect(tooMany.status).toBe(400);
    expect(await body(tooMany)).toEqual({ error: 'invalid_body' });
    expect((await put(guest.auth, env, 'livediagram', [{ id: 1 }])).status).toBe(400);
    expect(
      (await call('/offline-pointers/livediagram', { method: 'DELETE', auth: guest.auth, env }))
        .status,
    ).toBe(404);
    expect((await call('/offline-pointers/livediagram/x', { auth: guest.auth, env })).status).toBe(
      404,
    );
    expect(held.size).toBe(0);
  });

  it('limits writes per owner', async () => {
    const { kv, held } = fakeKv();
    const keys: string[] = [];
    let allowed = 1;
    const env = withKv(kv, {
      OFFLINE_POINTER_LIMITER: {
        limit: async ({ key }: { key: string }) => {
          keys.push(key);
          allowed -= 1;
          return { success: allowed >= 0 };
        },
      } as unknown as RateLimit,
    });
    const guest = await person('guest_g5', { guest: true });
    expect((await put(guest.auth, env, 'livediagram', [item('a')])).status).toBe(204);
    const over = await put(guest.auth, env, 'livediagram', [item('b')]);
    expect(over.status).toBe(429);
    expect(over.headers.get('Retry-After')).toBe('60');
    expect(await body(over)).toEqual({ error: 'rate_limited' });
    expect(keys).toEqual(['offline-pointers:guest_g5', 'offline-pointers:guest_g5']);
    expect(held.size).toBe(1);
  });

  it('keeps nothing and lists nothing without the namespace', async () => {
    const env = { ...h.db.env, OFFLINE_POINTERS: undefined };
    const guest = await person('guest_g6', { guest: true });
    expect((await put(guest.auth, env, 'livediagram', [item('a')])).status).toBe(204);
    expect(await list(guest.auth, env)).toEqual([]);
  });
});
