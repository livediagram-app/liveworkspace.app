import { IndexError, type IndexClient } from '@liveworkspace/index-client';
import type { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, expect, vi } from 'vitest';
import type { Bound, ItemNoun, TestRouteOptions } from './bindings';
import { communitySpaces } from './community-spaces-suite';

// An item's Community post end to end, the product's api and the Community service both real
// (liveworkspace/docs/specs/007-community/community.md). The service's own rules are tested with the service; the
// index's share links, passwords and Trash are faked here over `test_share_links`.

export const AUTHOR = 'user_author';

type Caller = { kind: string; personId?: string | null; teams?: { id: string }[] };
type Grant = { token: string; item: string; level: string; tab: string | null; exp: number };
type Hook = (
  id: string,
  who: { person: string | null; teams: unknown[]; code: string | null; create: boolean },
) => Grant | null;

/** Where each item stands at the index: in the Trash, behind a share password; and the codes made as public links (a
 *  post's). */
export const index = {
  trashed: new Set<string>(),
  password: new Set<string>(),
  public: new Set<string>(),
};

let doorsFor: (env: unknown, caller: Caller) => IndexClient | null = () => null;
let appClient: () => unknown = () => null;

/** The product's `index-service` with the index stood in for it, for its test file's `vi.mock`. A grant a request
 *  fetches (a link visitor's) is as the index would give it, by the env's `hook` (named late: its module may still be loading), and verified as the index signed it. */
export function withTestIndex<M extends { indexService: object }>(original: M, hook: () => string) {
  const grants = new Map<string, Grant>();
  const requestGrant = async (
    env: unknown,
    caller: Caller,
    itemId: string,
    share: { code: string } | null,
  ) => {
    const grant = ((env as Record<string, unknown>)[hook()] as Hook)(itemId, {
      person: caller.kind === 'delegate' ? (caller.personId ?? null) : null,
      teams: caller.kind === 'delegate' ? (caller.teams ?? []) : [],
      code: share?.code ?? null,
      create: false,
    });
    if (!grant) return { ok: false as const, status: 404, error: 'not_found' };
    grants.set(grant.token, grant);
    return {
      ok: true as const,
      grant: {
        grant: grant.token,
        level: grant.level,
        tabId: grant.tab,
        expiresAt: grant.exp * 1000,
      },
    };
  };
  const verifyGrant = async (_env: unknown, token: string, itemId: string) => {
    const grant = grants.get(token);
    return grant && grant.item === itemId ? grant : null;
  };
  return {
    ...original,
    indexService: { ...original.indexService, requestGrant, verifyGrant },
    indexFor: (env: unknown, caller: Caller) => doorsFor(env, caller),
    indexAppClient: () => appClient(),
    requestGrant,
  };
}

export type CommunityPostInput = {
  title: string;
  description: string;
  category: string;
  tags: string[];
  anonymous: boolean;
};

type CommunityService = {
  sql: DatabaseSync;
  read: Bound<[path: string, init?: RequestInit], Promise<Response>>;
};

export type CommunityBinding<E extends object> = ItemNoun & {
  /** The item's word for a reader of the test output. */
  noun: string;
  open: () => { db: { sql: DatabaseSync }; env: E };
  /** Has the accounts service answer for AUTHOR as Ada, #f97316, over whatever `fetch` is there. */
  people?: (env: E) => void;
  service: Bound<[env: E], CommunityService>;
  testIndexFor: Bound<[env: unknown, caller: unknown], IndexClient | null>;
  makeTestRouteContext: Bound<[method: string, path: string, opts?: TestRouteOptions], object>;
  handleItems: Bound<[ctx: unknown], Promise<Response>>;
  handleCommunity: Bound<[ctx: unknown], Promise<Response>>;
  handleCommunityOwnerRoutes: Bound<[ctx: unknown], Promise<Response | null>>;
  handleShare: Bound<[ctx: unknown], Promise<Response>>;
  handleCapabilities: Bound<[ctx: unknown], Response | Promise<Response>>;
  /** The room's own check of where the item's post stands. */
  check: (env: E, id: string) => Promise<unknown>;
  /** What the room answers liveworkspace's previews (its export door). */
  exportImage: (env: E, id: string, query: object) => Promise<{ status: string }>;
  /** The store's binding, which the Worker does without. */
  storeBinding: string;
  /** The Worker's bindings where the room fake alone won't answer as the real one does. */
  rooms?: (env: E) => object;
  /** An element of the first tab, `at` from its middle. */
  element: (i: number, at: number) => object;
  body: CommunityPostInput;
};

/** A product's Community, bound once per test file. Item `d1` is AUTHOR's, with one element, before each case. */
export function communityKit<E extends { COMMUNITY_KEY?: string; COMMUNITY_ENABLED?: string }>(
  f: CommunityBinding<E>,
) {
  const { item, store = item, body } = f;
  // Who is asking: in production the index reads it from the request's own bearer.
  let asking: string | null = null;
  let db: { sql: DatabaseSync };
  let env: E;
  let service: CommunityService;
  const spaces = communitySpaces({
    sql: () => db.sql,
    table: store,
    linkColumn: `${item}_id`,
    away: index.trashed,
    password: index.password,
  });

  // The index's doors this flow calls, over the test's tables: its share links (made, listed, revoked, resolved,
  // refusing an item in the Trash or behind a password), the item as it stands, and a copy.
  function indexDoors(env: unknown, caller: Caller): IndexClient | null {
    const base = f.testIndexFor(env, caller);
    if (!base) return null;
    const itemOf = (id: string) => {
      const row = db.sql
        .prepare(`SELECT owner_id, team_id, name FROM ${store} WHERE id = ?`)
        .get(id) as { owner_id: string; team_id: string | null; name: string } | undefined;
      if (!row) throw new IndexError(404, 'not_found');
      return {
        id,
        ownerId: row.owner_id,
        teamId: row.team_id,
        title: row.name,
        trashedAt: index.trashed.has(id) ? 5 : null,
      };
    };
    const doors: Partial<IndexClient> = {
      communityStanding: (id) =>
        spaces.standing(id, caller.kind === 'delegate' ? (caller.personId ?? null) : asking),
      getItem: async (id) => ({ item: itemOf(id) as never }),
      listShareLinks: async (id) => ({
        links: (
          db.sql.prepare(`SELECT code FROM test_share_links WHERE ${item}_id = ?`).all(id) as {
            code: string;
          }[]
        ).map((l) => ({ code: l.code }) as never),
        passwordSet: index.password.has(id),
      }),
      createShareLink: async (id, input = {}) => {
        const code = `CODE${Math.random().toString(36).slice(2, 12).toUpperCase()}`;
        db.sql
          .prepare(
            `INSERT INTO test_share_links (code, ${item}_id, role, tab_id, created_at) VALUES (?, ?, ?, NULL, 1)`,
          )
          .run(code, id, input.level ?? 'view');
        if (input.public) index.public.add(code);
        return { link: { code, itemId: id, level: input.level ?? 'view', tabId: null } as never };
      },
      revokeShareLink: async (code) => {
        db.sql.prepare('DELETE FROM test_share_links WHERE code = ?').run(code);
      },
      resolveShare: async (code, password) => {
        const link = db.sql
          .prepare(`SELECT ${item}_id AS id, role, tab_id FROM test_share_links WHERE code = ?`)
          .get(code) as { id: string; role: string; tab_id: string | null } | undefined;
        if (!link || index.trashed.has(link.id)) throw new IndexError(404, 'not_found');
        // A public link never asks for a password: behind one it is closed.
        if (index.password.has(link.id) && index.public.has(code))
          throw new IndexError(404, 'not_found');
        if (index.password.has(link.id) && !password)
          throw new IndexError(401, 'password_required');
        return { item: itemOf(link.id) as never, level: link.role as never, tabId: link.tab_id };
      },
      copyItem: async (id, input = {}) => ({
        item: {
          ...itemOf(id),
          id: `${id}-copy`,
          title: input.title ?? `Copy of ${itemOf(id).title}`,
          folderId: null,
          source: null,
          intent: null,
          summary: {},
          sharedVia: null,
          createdAt: 1,
          updatedAt: 1,
        } as never,
      }),
    };
    return { ...base, ...doors };
  }
  doorsFor = indexDoors;
  appClient = () => spaces.appClient;

  /** A request of AUTHOR's, or of the account given; null is a guest. */
  function owner(
    method: string,
    path: string,
    opts: { body?: unknown; clerk?: string | null } = {},
  ) {
    const clerk = opts.clerk === undefined ? AUTHOR : opts.clerk;
    asking = clerk ?? 'guest-1';
    return f.makeTestRouteContext(method, path, {
      env,
      owner: clerk ?? 'guest-1',
      accountUserId: clerk,
      body: opts.body,
    });
  }
  const community = (method: string, opts: { body?: unknown; clerk?: string | null } = {}) =>
    f.handleItems(owner(method, `/api/${item}s/d1/community`, opts));
  async function publish(
    over: Partial<CommunityPostInput> = {},
  ): Promise<{ id: string; shareCode: string }> {
    const res = await community('PUT', { body: { ...body, ...over } });
    expect(res.status).toBe(201);
    return (await res.json<{ post: { id: string; shareCode: string } }>()).post;
  }
  // What a page sees in the gallery: the ids of the listed posts.
  async function gallery(): Promise<string[]> {
    const res = await service.read('/posts');
    return (await res.json<{ posts: { id: string }[] }>()).posts.map((p) => p.id);
  }
  const check = () => f.check(env, 'd1');
  // Reports hide a post on the service; the item's next check closes its link.
  async function hideOnService(postId: string) {
    service.sql
      .prepare("UPDATE posts SET state = 'hidden', hidden_at = 77 WHERE id = ?")
      .run(postId);
    await check();
  }
  const count = (sql: string) => (db.sql.prepare(sql).get() as { n: number }).n;

  // The Worker's side of a request: no item store, so it settles the grant and hands the item's room the request,
  // which answers it with the room's Community post's link.
  function worker(): E {
    const over = f.rooms?.(env) ?? {};
    return new Proxy(env, {
      has: (target, key) => key !== f.storeBinding && key in target,
      get: (target, key) =>
        key === f.storeBinding
          ? undefined
          : (Reflect.get(key in over ? over : target, key) as unknown),
    });
  }
  /** Somebody else's request through a link, as it reaches the Worker: the grant is the index's to give. */
  const visitor = (method: string, path: string, code: string, extra: { body?: unknown } = {}) =>
    f.handleItems({
      ...f.makeTestRouteContext(method, path, {
        env,
        owner: 'guest-visitor',
        headers: { 'X-Share-Code': code },
        waitUntil: (p: Promise<unknown>) => void p,
        ...extra,
      }),
      env: worker(),
      grant: undefined,
    });
  const share = (code: string) =>
    f.handleShare(
      f.makeTestRouteContext('GET', `/api/share/${code}`, {
        env: worker(),
        owner: 'guest-visitor',
      }),
    );
  // Whether the link is open is the index's to say, so this is only the item's own part, its Community post.
  const drawnFor = async (code: string) =>
    (
      await f.exportImage(env, 'd1', {
        format: 'svg',
        tabId: null,
        code,
        appearance: null,
        ifVersion: null,
      })
    ).status;

  /** The item's first tab, `tab-<id>`, holding this. */
  function setTab(id: string, data: object, count = 0) {
    const tabId = `tab-${id}`;
    db.sql.prepare(`DELETE FROM ${store}_tabs WHERE ${store}_id = ?`).run(id);
    db.sql.prepare('DELETE FROM tabs WHERE id = ?').run(tabId);
    db.sql
      .prepare(
        "INSERT INTO tabs (id, name, data, updated_at, element_count, rev) VALUES (?, 'Tab', ?, 1, ?, 1)",
      )
      .run(tabId, JSON.stringify(data), count);
    db.sql
      .prepare(
        `INSERT INTO ${store}_tabs (${store}_id, tab_id, order_index, added_at) VALUES (?, ?, 0, 1)`,
      )
      .run(id, tabId);
  }
  // Holding `count` elements: publishing refuses an item with nothing to show.
  const setFirstTab = (id: string, count: number, at = 0) =>
    setTab(id, { elements: Array.from({ length: count }, (_, i) => f.element(i, at)) }, count);

  beforeEach(() => {
    index.trashed.clear();
    index.password.clear();
    index.public.clear();
    ({ db, env } = f.open());
    service = f.service(env);
    f.people?.(env);
    db.sql
      .prepare(
        `INSERT INTO test_${store}s (id, owner_id, name, created_at) VALUES ('d1', ?, 'Doc d1', 1)`,
      )
      .run(AUTHOR);
    setFirstTab('d1', 1);
    vi.spyOn(console, 'info').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  return {
    item,
    store,
    noun: f.noun,
    body,
    makeTestRouteContext: f.makeTestRouteContext,
    handleItems: f.handleItems,
    handleCommunity: f.handleCommunity,
    handleCommunityOwnerRoutes: f.handleCommunityOwnerRoutes,
    handleCapabilities: f.handleCapabilities,
    index,
    spaces,
    indexDoors,
    owner,
    community,
    publish,
    gallery,
    check,
    hideOnService,
    count,
    worker,
    visitor,
    share,
    drawnFor,
    setTab,
    setFirstTab,
    /** Names who the next request is from, where a case makes its own. */
    ask: (id: string) => void (asking = id),
    now: {
      get db() {
        return db;
      },
      get env() {
        return env;
      },
      get service() {
        return service;
      },
    },
  };
}

export type CommunityKit<E extends { COMMUNITY_KEY?: string; COMMUNITY_ENABLED?: string }> =
  ReturnType<typeof communityKit<E>>;
