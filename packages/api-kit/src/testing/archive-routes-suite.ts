// Archiving through a product's api: the suite every product's index routes run.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

export function describeArchiveRoutes<Ctx>(f: {
  /** The product's app id in the index: its name. */
  app: string;
  /** What its api calls an item: `document`, `project`, `design`. */
  item: string;
  handleIndexRoutes: (ctx: Ctx) => Promise<Response | null>;
  handleList: (ctx: Ctx) => Promise<Response>;
  makeTestRouteContext(method: string, path: string, opts: Record<string, unknown>): Ctx;
}): void {
  const { item } = f;
  // Archived for API clients (the MCP's archive and unarchive tools, the CLI's `archive` and `unarchive`;
  // liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Archived"): POST /api/<items>/:id/archive and
  // /unarchive pass to the index as the caller, its refusals answered as its own, and `archived=1` lists the Archived.

  const ENV = { INDEX_ORIGIN: 'https://index.test', INDEX_KEY: 'k' };
  const ITEM = {
    id: 'd1',
    app: f.app,
    ownerId: 'user_a',
    teamId: null,
    folderId: null,
    title: 'Old plan',
    createdAt: 1,
    updatedAt: 2,
    archivedAt: 3,
  };

  let calls: { method: string; path: string; body: unknown }[] = [];
  let answer: (path: string) => Response = () => Response.json({ item: ITEM });

  beforeEach(() => {
    calls = [];
    answer = () => Response.json({ item: ITEM });
    vi.stubGlobal('fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
      const req = new Request(input, init);
      const url = new URL(req.url);
      const text = await req.text();
      calls.push({
        method: req.method,
        // The index as its client reaches it, under /api/index or at its root.
        path: `${url.pathname.replace(/^\/api\/index/, '')}${url.search}`,
        body: text ? JSON.parse(text) : null,
      });
      return answer(url.pathname);
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const post = (path: string, body?: unknown) =>
    f.handleIndexRoutes(
      f.makeTestRouteContext('POST', path, {
        accountUserId: 'user_a',
        owner: 'user_a',
        token: { id: 'tok1' },
        env: ENV,
        grant: null,
        ...(body !== undefined ? { body } : {}),
      }),
    );

  describe(`POST /api/${item}s/:id/archive`, () => {
    it(`archives at the index and answers the ${item}`, async () => {
      const res = (await post(`/api/${item}s/d1/archive`))!;
      expect(res.status).toBe(200);
      expect(calls.map((c) => `${c.method} ${c.path}`)).toEqual(['POST /items/d1/archive']);
      const body = await res.json<Record<string, { id: string; name: string }>>();
      expect(body[item]).toMatchObject({ id: 'd1', name: 'Old plan' });
    });

    it('answers the index’s refusal as its own: not the owner, or in the Trash', async () => {
      answer = () => Response.json({ error: 'not_owner' }, { status: 403 });
      const notOwner = (await post(`/api/${item}s/d1/archive`))!;
      expect(notOwner.status).toBe(403);
      expect(await notOwner.json()).toEqual({ error: 'not_owner' });
      answer = () => Response.json({ error: 'trashed' }, { status: 409 });
      expect((await post(`/api/${item}s/d1/archive`))!.status).toBe(409);
    });
  });

  describe(`POST /api/${item}s/:id/unarchive`, () => {
    it('brings it back to the top of its own space unless told where', async () => {
      expect((await post(`/api/${item}s/d1/unarchive`))!.status).toBe(200);
      expect(
        (await post(`/api/${item}s/d1/unarchive`, { folderId: 'f1', teamId: 't1' }))!.status,
      ).toBe(200);
      expect(calls.map((c) => [c.method, c.path, c.body])).toEqual([
        ['PATCH', '/items/d1?from=archived', { folderId: null, teamId: null }],
        ['PATCH', '/items/d1?from=archived', { folderId: 'f1', teamId: 't1' }],
      ]);
    });

    it('moves nothing for one that is not archived: the index refuses it, 409', async () => {
      answer = () => Response.json({ error: 'not_archived' }, { status: 409 });
      const res = (await post(`/api/${item}s/d1/unarchive`))!;
      expect(res.status).toBe(409);
      expect(await res.json()).toEqual({ error: 'not_archived' });
    });

    it('refuses a body that names no place, without asking the index', async () => {
      const res = (await post(`/api/${item}s/d1/unarchive`, { folderId: 7 }))!;
      expect(res.status).toBe(400);
      expect(await res.json()).toEqual({ error: 'invalid_body' });
      expect(calls).toEqual([]);
    });

    it('leaves another door to the rest of the routes', async () => {
      expect(
        await f.handleIndexRoutes(
          f.makeTestRouteContext('GET', `/api/${item}s/d1/archive`, { env: ENV }),
        ),
      ).toBeNull();
    });
  });

  describe(`GET /api/${item}s?archived=1`, () => {
    it('lists the Archived view at the index', async () => {
      answer = () => Response.json({ items: [ITEM], nextCursor: null });
      const res = await f.handleList(
        f.makeTestRouteContext('GET', `/api/${item}s?team=all&archived=1&limit=5`, {
          accountUserId: 'user_a',
          owner: 'user_a',
          env: ENV,
          grant: null,
        }),
      );
      expect(res.status).toBe(200);
      expect(calls[0]!.path).toContain('view=archived');
      const body = await res.json<Record<string, { id: string }[]>>();
      expect(body[`${item}s`]!.map((d) => d.id)).toEqual(['d1']);
    });
  });

  describe(`GET /api/${item}s?shared=1`, () => {
    it('lists the index’s Shared With Me in this app, with the role and no folder or space', async () => {
      answer = () =>
        Response.json({
          shared: [
            {
              item: { ...ITEM, ownerId: 'user_b', folderId: 'f_theirs', sharedVia: 'CODE' },
              code: 'CODE',
              level: 'participate',
              tabId: null,
              lastSeenAt: 4,
            },
          ],
          nextCursor: null,
        });
      const res = await f.handleList(
        f.makeTestRouteContext('GET', `/api/${item}s?shared=1&q=plan&limit=5`, {
          accountUserId: 'user_a',
          owner: 'user_a',
          env: ENV,
          grant: null,
        }),
      );
      expect(res.status).toBe(200);
      const asked = new URL(calls[0]!.path, 'https://index.test');
      expect(asked.pathname).toBe('/shared');
      expect(Object.fromEntries(asked.searchParams)).toEqual({ app: f.app, q: 'plan', limit: '5' });
      const body = await res.json<Record<string, object[]>>();
      expect(body[`${item}s`]).toMatchObject([
        { id: 'd1', role: 'participate', folderId: null, teamId: null },
      ]);
    });
  });
}
