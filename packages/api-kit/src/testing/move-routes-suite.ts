// Moving an item through a product's api: the suite every product's index routes run. What a move does and who may make
// one is the shared door's (@liveworkspace/index-app move-doors.test.ts); this holds each product's wiring to it.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

export function describeMoveRoutes<Ctx>(f: {
  /** The product's app id in the index: its name. */
  app: string;
  /** What its api calls an item: `document`, `project`, `design`. */
  item: string;
  handleIndexRoutes: (ctx: Ctx) => Promise<Response | null>;
  makeTestRouteContext(method: string, path: string, opts: Record<string, unknown>): Ctx;
}): void {
  const { item } = f;
  const ENV = { INDEX_ORIGIN: 'https://index.test', INDEX_KEY: 'k' };
  const ITEM = {
    id: 'd1',
    app: f.app,
    ownerId: 'user_a',
    teamId: null,
    folderId: null,
    title: 'Budget',
    createdAt: 1,
    updatedAt: 2,
    trashedAt: null,
    archivedAt: null,
    sharedVia: null,
  };

  let calls: { method: string; path: string; body: unknown }[] = [];
  let refusal: Response | null = null;

  beforeEach(() => {
    calls = [];
    refusal = null;
    vi.stubGlobal('fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
      const req = new Request(input, init);
      const path = new URL(req.url).pathname.replace(/^\/api\/index/, '');
      const text = await req.text();
      const body = text ? (JSON.parse(text) as object) : null;
      calls.push({ method: req.method, path, body });
      if (refusal && req.method === 'PATCH') return refusal;
      if (path.endsWith('/share')) return Response.json({ links: [], passwordSet: false });
      return Response.json({ item: { ...ITEM, ...(req.method === 'PATCH' ? body : {}) } });
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  const call = async (method: string, query = '', body?: unknown) =>
    (await f.handleIndexRoutes(
      f.makeTestRouteContext(method, `/api/${item}s/d1/move${query}`, {
        accountUserId: 'user_a',
        owner: 'user_a',
        token: { id: 'tok1' },
        teams: [{ id: 't1', name: 'Finance', role: 'member' }],
        env: ENV,
        grant: null,
        ...(body !== undefined ? { body } : {}),
      }),
    ))!;

  describe(`/api/${item}s/:id/move`, () => {
    it('GET says what a move would do and moves nothing', async () => {
      const res = await call('GET', '?team=t1');
      expect(res.status).toBe(200);
      expect(await res.json()).toMatchObject({
        move: { id: 'd1', name: 'Budget', changesSpace: true, to: { teamId: 't1' } },
      });
      expect(calls.every((c) => c.method === 'GET')).toBe(true);
    });

    it(`POST moves it at the index and answers the ${item}`, async () => {
      const res = await call('POST', '', { folderId: 'f1', teamId: 't1' });
      expect(res.status).toBe(200);
      expect(calls.at(-1)).toEqual({
        method: 'PATCH',
        path: '/items/d1',
        body: { folderId: 'f1', teamId: 't1' },
      });
      expect((await res.json<Record<string, unknown>>())[item]).toMatchObject({
        id: 'd1',
        folderId: 'f1',
        teamId: 't1',
      });
    });

    it('answers the index’s refusal as its own, and refuses a body that names no place', async () => {
      refusal = Response.json({ error: 'not_team_member' }, { status: 403 });
      const res = await call('POST', '', { folderId: null, teamId: 't2' });
      expect(res.status).toBe(403);
      expect(await res.json()).toEqual({ error: 'not_team_member' });
      expect((await call('POST', '', {})).status).toBe(400);
    });
  });
}
