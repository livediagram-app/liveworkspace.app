// The conversion job with nothing stood in for: accounts', the index's, media's and subscription's own doors and
// databases, reached over the bindings and keys each really has (accounts to the index and subscription, the index to
// media). A call is dropped at every point the job makes one, and the account ends converted with everything it had.
import type { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import index from '../../../index/src/index';
import { testDb as indexDb, type TestDb as IndexDb } from '../../../index/src/test-sqlite-d1';
import media from '../../../media/src/index';
import { testDb as mediaDb, type TestDb as MediaDb } from '../../../media/src/test-sqlite-d1';
import { asApp, call as billingCall, subscribe } from '../../../subscription/src/test-kit';
import {
  testDb as billingDb,
  type TestDb as BillingDb,
} from '../../../subscription/src/test-sqlite-d1';
import type { Env } from '../../src/env.ts';
import { runOwnSpaceJob } from '../../src/own-spaces/job.ts';
import { callOwnSpace } from '../../src/own-spaces/services.ts';
import { TOKENS_RUN_OUT_MS } from '../../src/teams/own-space.ts';
import { addUser, testD1 } from '../../src/test-d1.ts';

const ADA = 'user_ada';
const SPACE = `my_${ADA}`;
const START = Date.UTC(2027, 0, 10, 12);
const ctx = {
  waitUntil: () => {},
  passThroughOnException: () => {},
} as unknown as ExecutionContext;

let now: number;
let env: Env;
let sql: DatabaseSync;
let idx: IndexDb;
let pics: MediaDb;
let billing: BillingDb;
/** Every call the job made, and the one to drop (after the service has done it, or before). */
let calls: string[];
let drop: { at: number; after: boolean } | null;

/** Notes a call, and loses it, or its answer, when it is the one to drop. */
async function carry(what: string, send: () => Promise<Response>): Promise<Response> {
  const n = calls.push(what) - 1;
  const lost = drop?.at === n ? drop : null;
  if (lost && !lost.after) throw new Error('lost');
  const res = await send();
  if (lost) throw new Error('lost');
  return res;
}

beforeEach(async () => {
  now = START;
  vi.useFakeTimers({ now, toFake: ['Date'] });
  for (const level of ['info', 'warn', 'error', 'log'] as const)
    vi.spyOn(console, level).mockImplementation(() => {});
  calls = [];
  drop = null;
  const d1 = testD1();
  sql = d1.sql;
  addUser(sql, { id: ADA, name: 'Ada Byron', email: 'ada@example.com' });
  addUser(sql, { id: 'user_bea', name: 'Bea', email: 'bea@example.com' });
  billing = billingDb({ SUBSCRIPTION_KEY_LIVEWORKSPACE: 'lw-key' } as Partial<BillingDb['env']>);
  pics = mediaDb({ INDEX_KEY_MEDIA: 'index-media-key' });
  idx = indexDb({
    INDEX_KEY_MEDIA: 'index-media-key',
    MEDIA: {
      fetch: async (url: string, init?: RequestInit) =>
        media.fetch(new Request(url, init), pics.env),
    } as unknown as Fetcher,
  });
  env = {
    AUTH_DB: d1.db,
    INDEX_URL: 'https://liveworkspace.app/api/index',
    INDEX_MERGE_KEY: 'merge-key',
    INDEX: {
      fetch: async (url: string, init?: RequestInit) =>
        carry(`index ${String(init?.body).includes('"media"') ? 'media' : ''}`, () =>
          index.fetch(new Request(url, init), idx.env, ctx),
        ),
    },
    SUBSCRIPTION_KEY: 'lw-key',
    SUBSCRIPTION: {
      fetch: async (url: string, init?: RequestInit) =>
        carry('subscription', () =>
          billingCall(billing.env, new URL(url).pathname.replace('/api/subscription', ''), init),
        ),
    },
  } as unknown as Env;

  // Ada's work: two files, one filed, a picture and a saved shape, and Pro with some of the month used.
  idx.sql.exec(`
    INSERT INTO folders (id, name, owner_id, scope, created_at, updated_at) VALUES ('f', 'Plans', '${ADA}', 'p:${ADA}', 1, 1);
    INSERT INTO items (id, app, kind, owner_id, scope, folder_id, title, summary, created_at, updated_at) VALUES
      ('one', 'livediagram', 'canvas', '${ADA}', 'p:${ADA}', 'f', 'One', '{}', 1, 1),
      ('two', 'liveplanner', 'plan', '${ADA}', 'p:${ADA}', NULL, 'Two', '{}', 1, 1),
      ('beas', 'liveplanner', 'plan', 'user_bea', 'p:user_bea', NULL, 'Bea’s', '{}', 1, 1);`);
  for (const [id, owner] of [
    ['pic', ADA],
    ['beas-pic', 'user_bea'],
  ] as const)
    pics.sql
      .prepare(
        `INSERT INTO images (id, owner, app, content_type, byte_size, width, height, sha256, created_at)
         VALUES (?, ?, 'livediagram.app', 'image/png', 10, 1, 1, ?, 1)`,
      )
      .run(id, owner, `sha_${id}`);
  await subscribe(billing.env, `p:${ADA}`, now);
  await spends(4);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

const spends = (amount: number) =>
  asApp(billing.env, '/spend', { owner: `p:${ADA}`, meter: 'aiCredits', amount });
/** What each name of hers is told, as the apps ask. */
const plans = async () =>
  Promise.all(
    [`p:${ADA}`, `t:${SPACE}`].map(async (owner) => {
      const res = await asApp(billing.env, '/entitlement', { owner });
      return ((await res.json()) as { tier: string }).tier;
    }),
  );
const all = (db: DatabaseSync, table: string) =>
  db.prepare(`SELECT * FROM ${table}`).all() as Record<string, unknown>[];
const queue = (action = 'convert') =>
  sql.exec(`INSERT INTO own_space_job (person_id, action, queued_at) VALUES ('${ADA}', '${action}', 1)
    ON CONFLICT (person_id) DO UPDATE SET action = excluded.action, state = 'queued', tries = 0`);
const on = () =>
  sql.exec(`INSERT INTO own_space_switch (name, is_on, changed_at) VALUES ('job', 1, 1)
    ON CONFLICT (name) DO UPDATE SET is_on = 1`);
const run = () => runOwnSpaceJob(env.AUTH_DB, callOwnSpace(env));
const waits = () => vi.setSystemTime((now += TOKENS_RUN_OUT_MS + 1));
const job = () => all(sql, 'own_space_job')[0]!;

/** She is wholly converted, and Bea is as she was. */
async function converted() {
  expect(job(), String(job()['error'])).toMatchObject({ state: 'done' });
  expect(idx.sql.prepare('SELECT id, team_id, scope FROM items ORDER BY id').all()).toEqual([
    { id: 'beas', team_id: null, scope: 'p:user_bea' },
    { id: 'one', team_id: SPACE, scope: `t:${SPACE}` },
    { id: 'two', team_id: SPACE, scope: `t:${SPACE}` },
  ]);
  expect(all(idx.sql, 'folders')).toMatchObject([{ team_id: SPACE, scope: `t:${SPACE}` }]);
  expect(pics.sql.prepare('SELECT id, owner, private_to FROM images ORDER BY id').all()).toEqual([
    { id: 'beas-pic', owner: 'user_bea', private_to: null },
    { id: 'pic', owner: `team:${SPACE}`, private_to: ADA },
  ]);
  expect(all(billing.sql, 'subscriptions')).toMatchObject([
    { owner: `t:${SPACE}`, state: 'active' },
  ]);
  expect(all(billing.sql, 'spend_counters')).toHaveLength(1);
  expect(await plans()).toEqual(['pro', 'pro']);
}

describe('the whole job over the real services', () => {
  it('converts an account, Pro at every step, and counts the same before and after', async () => {
    const used = all(billing.sql, 'spend_counters')[0]!;
    on();
    queue();
    await run();
    expect(await plans()).toEqual(['pro', 'pro']);
    waits();
    const real = env.INDEX!;
    env.INDEX = {
      fetch: async (...args: Parameters<Fetcher['fetch']>) => {
        expect(await plans()).toEqual(['pro', 'pro']);
        return real.fetch(...args);
      },
    } as unknown as Fetcher;
    await run();
    await converted();
    expect(all(billing.sql, 'spend_counters')[0]).toEqual({ ...used, owner: `t:${SPACE}` });
    const [before, after] = [job()['before'], job()['after']].map((t) => JSON.parse(String(t)));
    expect(before).toMatchObject({
      index: { live: 2, folders: 1 },
      media: { images: 1 },
      subscription: { plan: 'pro' },
    });
    expect({ ...after, index: { ...after.index, old: 0 } }).toMatchObject({
      index: { live: 2, folders: 1 },
      media: { images: 1 },
      subscription: { plan: 'pro' },
      members: [ADA],
    });
  });

  // The calls of a run from start to finish, as the test above makes them.
  for (const after of [false, true])
    for (let at = 0; at < 10; at++)
      it(`loses nothing when call ${at + 1} ${after ? 'is done and its answer lost' : 'never arrives'}`, async () => {
        on();
        queue();
        await run();
        waits();
        drop = { at, after };
        await run();
        expect(calls.length).toBeGreaterThan(at);
        drop = null;
        await run();
        await converted();
      });

  it('puts an account back exactly as it was', async () => {
    const held = () => [
      all(idx.sql, 'items'),
      all(idx.sql, 'folders'),
      all(pics.sql, 'images'),
      all(billing.sql, 'subscriptions'),
      all(billing.sql, 'spend_counters'),
    ];
    const before = held();
    on();
    queue();
    await run();
    waits();
    await run();
    await converted();
    queue('put_back');
    await run();
    expect(job()).toMatchObject({ state: 'put_back', error: null });
    expect(held()).toEqual(before);
    expect(await plans()).toEqual(['pro', 'pro']);
  });
});
