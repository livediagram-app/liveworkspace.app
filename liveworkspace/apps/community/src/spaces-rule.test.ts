// Posts from any space, and an organisation's switch (liveworkspace/docs/specs/007-community/community.md "Who may
// publish, edit and remove"): whose post is whose, what a Worker from before the rule can and can't do to one, posts
// closed before it, and turning publishing off for a whole organisation at once. Accounts is the stand-in `switches`.
import type { CommunityApp } from '@liveworkspace/community';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { COMMUNITY_SWEEP_EVERY_MS } from './config';
import worker from './index';
import { PUBLIC_POST } from './rows';
import { sweepApp } from './sweep';
import { testDb, type TestDb } from './test-sqlite-d1';

const LP: CommunityApp = 'liveplanner.app';
const BASE = 'https://www.liveworkspace.app/api/community';
const NOW = 100 * COMMUNITY_SWEEP_EVERY_MS;

let db: TestDb;
let switches: Record<string, { off: boolean; at: number }>;
let accountsDown: boolean;
let asks: string[][];
// What the app's door answers for each post the sweep asks about.
let door: (post: { id: string; spaces?: boolean }) => Record<string, unknown> | null;

const ctx = {
  waitUntil: () => {},
  passThroughOnException: () => {},
} as unknown as ExecutionContext;

beforeEach(() => {
  switches = {};
  accountsDown = false;
  asks = [];
  door = ({ id }) => ({ id, state: 'public', spaces: true, organisation: null });
  db = testDb({
    APP_ORIGIN_LIVEPLANNER: 'https://www.liveplanner.app',
    ACCOUNTS: {
      fetch: async (_url, init) => {
        if (accountsDown) return new Response(null, { status: 503 });
        const { organisations } = JSON.parse(String(init?.body)) as { organisations: string[] };
        asks.push(organisations);
        return Response.json({
          organisations: organisations.flatMap((id) =>
            switches[id] ? [{ id, ...switches[id] }] : [],
          ),
        });
      },
    },
  });
  vi.stubGlobal('fetch', async (_url: string, init: RequestInit) => {
    const { posts } = JSON.parse(String(init.body)) as {
      posts: { id: string; spaces?: boolean }[];
    };
    return Response.json({ states: posts.flatMap((p) => door(p) ?? []) });
  });
  vi.spyOn(console, 'info').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const app = (path: string, method = 'GET', body?: unknown) =>
  worker.fetch(
    new Request(`${BASE}/app${path}`, {
      method,
      headers: { Authorization: 'Bearer lp-key', 'X-Community-App': LP },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    }),
    db.env,
    ctx,
  );
const answer = async (res: Response) => [
  res.status,
  ((await res.json().catch(() => null)) as { error?: string } | null)?.error,
];
const publish = (document: string, owner: string, over: Record<string, unknown> = {}) =>
  app(`/documents/${document}`, 'PUT', {
    owner,
    shareCode: `CODE${document}${owner}`,
    documentState: 'public',
    author: { name: owner, color: '#f97316' },
    input: {
      title: `Plan ${document}`,
      description: 'Every step of a product launch, on one board.',
      category: 'other',
      tags: [],
      anonymous: false,
    },
    spaces: true,
    organisation: 'org',
    create: true,
    ...over,
  });
const old = { spaces: undefined, organisation: undefined };
const read = async (document: string, owner: string) =>
  (await (await app(`/documents/${document}?owner=${owner}`)).json()) as {
    post: { id: string; own: boolean; spaces: boolean; likeCount: number } | null;
    spaces?: true;
  };
const sync = (document: string, state: string, over: Record<string, unknown> = {}) =>
  app('/sync', 'POST', { documents: [{ document, state, ...over }], gone: [] });
const gallery = async (search = '') => {
  const res = await worker.fetch(new Request(`${BASE}/posts?app=${LP}${search}`), db.env, ctx);
  return ((await res.json()) as { posts: { title: string }[] }).posts.map((p) => p.title).sort();
};
const nudge = (id: string) =>
  worker.fetch(
    new Request(`https://community/api/community/organisations/${id}/publishing`, {
      method: 'POST',
    }),
    db.env,
    ctx,
  );
const row = (document: string) =>
  db.sql
    .prepare('SELECT document_state, space_rule, organisation FROM posts WHERE document = ?')
    .get(document);

describe('a post in a shared space', () => {
  it('is its publisher’s: another member can’t publish over it, and only an admin removes it for them', async () => {
    expect((await publish('d1', 'user_a')).status).toBe(201);
    expect(await answer(await publish('d1', 'user_b'))).toEqual([409, 'already_published']);
    // Nor through an app older than the rule, where another owner's publish replaced it.
    expect(await answer(await publish('d1', 'user_b', old))).toEqual([409, 'already_published']);
    expect(await read('d1', 'user_b')).toMatchObject({ post: { own: false }, spaces: true });
    expect((await app('/documents/d1?owner=user_b', 'DELETE')).status).toBe(404);
    expect((await app('/documents/d1?owner=user_b&admin=1', 'DELETE')).status).toBe(204);
    expect((await read('d1', 'user_a')).post).toBeNull();
  });

  it('is its publisher’s to remove by its id, wherever the file is now, and nobody else’s', async () => {
    await publish('d1', 'user_a');
    const { id } = (await read('d1', 'user_a')).post!;
    expect((await app(`/posts/${id}?owner=user_b`, 'DELETE')).status).toBe(404);
    expect((await app(`/posts/${id}`, 'DELETE')).status).toBe(400);
    const removed = await app(`/posts/${id}?owner=user_a`, 'DELETE');
    // With the post's link, which the app has the index take away in their name.
    expect([removed.status, await removed.json()]).toEqual([200, { shareCode: 'CODEd1user_a' }]);
    expect(await gallery()).toEqual([]);
  });

  it('hidden after reports, is final for its publisher, an admin and another member', async () => {
    await publish('d1', 'user_a');
    const { id } = (await read('d1', 'user_a')).post!;
    db.sql.exec("UPDATE posts SET state = 'hidden', hidden_at = 5");
    for (const res of [
      await app('/documents/d1?owner=user_b&admin=1', 'DELETE'),
      await app(`/posts/${id}?owner=user_a`, 'DELETE'),
      await publish('d1', 'user_b'),
    ])
      expect(await answer(res)).toEqual([409, 'post_hidden']);
  });

  it('goes with its publisher’s account, whoever’s the file is', async () => {
    await publish('d1', 'user_a');
    await publish('d2', 'user_b');
    await app('/copiers/forget', 'POST', { copier: 'hash', owner: 'user_a' });
    expect(await gallery()).toEqual(['Plan d2']);
  });
});

describe('a post closed since before the rule', () => {
  // As the service held it: published by an app from before, then closed when its file moved into a team.
  beforeEach(async () => {
    await publish('d1', 'user_a', old);
    await sync('d1', 'closed');
    db.sql.exec('UPDATE posts SET like_count = 7');
  });

  it('is never listed again by the sweep, which asks about it by the old rule', async () => {
    const asked: unknown[] = [];
    door = (post) => {
      asked.push(post);
      return { id: post.id, state: 'closed' };
    };
    await sweepApp(db.env, LP, NOW);
    expect(asked).toEqual([{ id: 'd1', code: 'CODEd1user_a', owner: 'user_a' }]);
    expect(await gallery()).toEqual([]);
    expect(row('d1')).toMatchObject({ document_state: 'closed', space_rule: 0 });
    expect((await read('d1', 'user_a')).post).toMatchObject({ spaces: false });
  });

  it('is listed again when its publisher publishes it again, with its likes', async () => {
    expect((await publish('d1', 'user_a', { create: undefined })).status).toBe(200);
    expect(await gallery()).toEqual(['Plan d1']);
    expect((await read('d1', 'user_a')).post).toMatchObject({ spaces: true, likeCount: 7 });
  });

  it('gives way to another member’s', async () => {
    expect((await publish('d1', 'user_b')).status).toBe(201);
    expect((await read('d1', 'user_b')).post).toMatchObject({ own: true, likeCount: 0 });
  });

  it('is listed again once its file is back in its publisher’s own work, as before', async () => {
    door = ({ id }) => ({ id, state: 'public' });
    await sweepApp(db.env, LP, NOW);
    expect(await gallery()).toEqual(['Plan d1']);
  });
});

describe('a post listed when the rule arrives', () => {
  it('is under it from its first check, so a move into a team made after that keeps it', async () => {
    await publish('d1', 'user_a', old);
    expect(row('d1')).toMatchObject({ space_rule: 0 });
    door = (post) => {
      expect(post.spaces).toBe(true);
      return { id: post.id, state: 'public', spaces: true, organisation: 'org' };
    };
    await sweepApp(db.env, LP, NOW);
    expect(row('d1')).toEqual({ document_state: 'public', space_rule: 1, organisation: 'org' });
    // Behind a password for a while, and back.
    await sync('d1', 'closed', { spaces: true, organisation: 'org' });
    expect(await gallery()).toEqual([]);
    await sweepApp(db.env, LP, NOW * 2);
    expect(await gallery()).toEqual(['Plan d1']);
  });
});

describe('an app or index from before the rule', () => {
  it('can close a post under it, and never remove it', async () => {
    await publish('d1', 'user_a');
    for (const change of [
      () => sync('d1', 'away'),
      () => app('/sync', 'POST', { documents: [], gone: ['d1'] }),
      async () => {
        door = ({ id }) => ({ id, state: 'away' });
        await sweepApp(db.env, LP, NOW);
      },
    ]) {
      await change();
      expect(row('d1')).toMatchObject({ document_state: 'closed', space_rule: 1 });
      // The next answer that knows the rule puts it right.
      await sync('d1', 'public', { spaces: true, organisation: 'org' });
      expect(await gallery()).toEqual(['Plan d1']);
    }
  });

  it('removes one by the rule once the answer knows it, and one from before as it always did', async () => {
    await publish('d1', 'user_a');
    await sync('d1', 'away', { spaces: true, organisation: null });
    expect(row('d1')).toBeUndefined();
    await publish('d2', 'user_a', old);
    await sync('d2', 'away');
    expect(row('d2')).toBeUndefined();
    await publish('d3', 'user_a');
    await app('/sync', 'POST', { documents: [], gone: ['d3'], spaces: true });
    expect(row('d3')).toBeUndefined();
  });

  it('left out of an answer (accounts could not speak for its team), a post stays as it was', async () => {
    await publish('d1', 'user_a');
    door = () => null;
    await sweepApp(db.env, LP, NOW);
    expect(await gallery()).toEqual(['Plan d1']);
  });
});

describe('an organisation turning publishing off', () => {
  const turn = async (off: boolean, at: number) => {
    switches.org = { off, at };
    return (await nudge('org')).status;
  };

  it('takes its posts out of every public read at once, and lists the same ones again', async () => {
    await publish('d1', 'user_a');
    await publish('d2', 'user_b', { organisation: null });
    await publish('d3', 'user_b', { organisation: 'other' });
    const { id } = (await read('d1', 'user_a')).post!;
    db.sql
      .prepare(
        "INSERT INTO likes (post_id, liker_key, network_hash, created_at) VALUES (?, 'k', 'n', ?)",
      )
      .run(id, Date.now());
    const post = (path = '', method = 'GET') =>
      worker.fetch(
        new Request(`${BASE}/posts/${id}${path}?app=${LP}`, {
          method,
          headers: { 'X-Community-Key': '0b7a2b6e-1c3d-4e5f-8a9b-0c1d2e3f4a5b' },
        }),
        db.env,
        ctx,
      );
    const elsewhere = async (path: string) =>
      (await worker.fetch(new Request(`${BASE}${path}?app=${LP}`), db.env, ctx)).text();
    expect((await post()).status).toBe(200);
    expect(await turn(true, 10)).toBe(204);
    expect(await gallery()).toEqual(['Plan d2', 'Plan d3']);
    expect((await post()).status).toBe(404);
    expect((await post('/like', 'PUT')).status).toBe(404);
    for (const path of ['/featured', '/sitemap', '/start'])
      expect(await elsewhere(path)).not.toContain(id);
    expect(JSON.parse(await elsewhere('/facets'))).toMatchObject({ total: 2 });
    // Still its publisher's, to see and remove.
    const mine = (await (await app('/mine?owner=user_a')).json()) as { posts: unknown[] };
    expect(mine.posts).toHaveLength(1);
    expect(await turn(false, 20)).toBe(204);
    expect(await gallery()).toEqual(['Plan d1', 'Plan d2', 'Plan d3']);
    expect((await read('d1', 'user_a')).post).toMatchObject({ id });
  });

  it('refuses to publish or edit for it, asking again first so a lost nudge never holds it up', async () => {
    await publish('d1', 'user_a');
    await turn(true, 10);
    expect(await answer(await publish('d2', 'user_a'))).toEqual([409, 'organisation_off']);
    expect(await answer(await publish('d1', 'user_a', { create: undefined }))).toEqual([
      409,
      'organisation_off',
    ]);
    // Accounts silent: it stays off.
    accountsDown = true;
    expect((await publish('d2', 'user_a')).status).toBe(409);
    accountsDown = false;
    switches.org = { off: false, at: 20 };
    expect((await publish('d2', 'user_a')).status).toBe(201);
  });

  it('keeps the newest answer, whichever order they land in, and the last one while accounts is silent', async () => {
    await publish('d1', 'user_a');
    await turn(true, 20);
    await turn(false, 10);
    expect(await gallery()).toEqual([]);
    accountsDown = true;
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect((await nudge('org')).status).toBe(503);
    expect(await gallery()).toEqual([]);
  });

  it('is caught by the sweep when the nudge was lost, with one question a run', async () => {
    await publish('d1', 'user_a');
    await publish('d2', 'user_a');
    switches.org = { off: true, at: 10 };
    door = ({ id }) => ({ id, state: 'public', spaces: true, organisation: 'org' });
    await sweepApp(db.env, LP, NOW);
    expect(asks).toEqual([['org']]);
    expect(await gallery()).toEqual([]);
    // The posts themselves are as they were: nothing to put back when it is turned on.
    expect(row('d1')).toMatchObject({ document_state: 'public' });
  });

  it('takes nothing on the nudge’s word: an organisation accounts does not know, or a bad one', async () => {
    await publish('d1', 'user_a');
    expect((await nudge('org')).status).toBe(204);
    expect(await gallery()).toEqual(['Plan d1']);
    expect((await nudge('not%20an%20id')).status).toBe(400);
    const get = await worker.fetch(
      new Request(`${BASE}/organisations/org/publishing`),
      db.env,
      ctx,
    );
    expect(get.status).toBe(404);
    db.env.COMMUNITY_RATE_LIMITER = { limit: async () => ({ success: false }) };
    expect((await nudge('org')).status).toBe(429);
  });

  it('is one row for an organisation of any size, and every public read stays on its index', async () => {
    const insert = db.sql.prepare(
      `INSERT INTO posts (id, app, document, share_code, owner, author_name, author_color, title, description,
         category, search_text, published_at, updated_at, space_rule, organisation)
       VALUES (?, 'liveplanner.app', ?, ?, 'o', 'A', '#000000', ?, 'A post.', 'other', 'p', ?, 1, 1, ?)`,
    );
    db.sql.exec('BEGIN');
    for (let i = 0; i < 3_000; i++)
      insert.run(`p${i}`, `d${i}`, `c${i}`, `P${i}`, i, i < 2_990 ? 'org' : null);
    db.sql.exec('COMMIT');
    await turn(true, 10);
    expect(await gallery()).toHaveLength(10);
    const plan = (sql: string, ...binds: string[]) =>
      db.sql
        .prepare(`EXPLAIN QUERY PLAN ${sql}`)
        .all(...binds)
        .map((r) => String((r as { detail: string }).detail));
    for (const [order, index] of [
      ['p.published_at DESC', 'idx_posts_new'],
      ['p.like_count DESC, p.published_at DESC', 'idx_posts_loved'],
      ['p.copy_count DESC, p.published_at DESC', 'idx_posts_copied'],
    ]) {
      const steps = plan(
        `SELECT p.id FROM posts p WHERE ${PUBLIC_POST} ORDER BY ${order} LIMIT 25`,
        LP,
      );
      expect(steps[0]).toContain(
        `SEARCH p USING INDEX ${index} (app=? AND state=? AND document_state=?)`,
      );
      expect(steps.join('\n')).toContain('SEARCH o USING PRIMARY KEY (id=?)');
      expect(steps.join('\n')).not.toMatch(/SCAN|TEMP B-TREE/);
    }
  });
});
