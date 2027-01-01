import { SITE_VISIT } from '@liveworkspace/community';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Bound, ItemNoun, TestEnv, ReachedContext } from './bindings';

// The doors API clients (the MCP server, the CLI) still call, answered from the index in the shapes they have always read
// (index-app's client routes): each is one index request per page, as the caller (an API token's account, with this app's
// key).
export function describeIndexAdapters(
  f: ItemNoun & {
    handleFolders: Bound<[ctx: unknown], Promise<Response>>;
    handleItemIndexRoutes: Bound<[ctx: unknown], Promise<Response | null>>;
    handleItemList: Bound<[ctx: unknown], Promise<Response>>;
    handleShare: Bound<[ctx: unknown], Promise<Response>>;
    handleTeams: Bound<[ctx: unknown], Promise<Response>>;
    handleTrash: Bound<[ctx: unknown], Promise<Response>>;
    /** The item room's binding. */
    room: string;
    /** Whether taking an item offline first tells its room to keep its pictures, so the product tests that door itself. */
    keepsImages?: boolean;
    /** Whether a role, expiry or tab it cannot read is refused by name. */
    refusesShareBody?: boolean;
    /** The least a new link gives, where that is not a Viewer's (livehuddle offers no Viewer link). */
    linkRole?: 'participate';
    /** What a link's answer says beyond every product's. */
    linkFields?: Record<string, unknown>;
    /** Whether a share code is answered through the item's room, so the product tests that door itself. */
    roomAnswersShare?: boolean;
    /** The product, as its packages and origin name it. */
    app: string;
  },
): void {
  const {
    item,
    handleFolders,
    handleItemIndexRoutes,
    handleItemList,
    handleShare,
    handleTeams,
    handleTrash,
    room,
    keepsImages,
    refusesShareBody,
    linkRole = 'view',
    linkFields = {},
    roomAnswersShare,
    app,
  } = f;
  const Item = `${item[0]!.toUpperCase()}${item.slice(1)}`;
  describe('index adapters', () => {
    // An item with no Community post: the share resolve asks its room (routes/share.ts).
    const ENV = {
      INDEX_ORIGIN: 'https://index.test',
      INDEX_KEY: 'k',
      [room]: {
        idFromName: (name: string) => name,
        get: () => ({ community: async () => null }),
      },
    } as unknown as TestEnv;

    const entry = (id: string, over: Record<string, unknown> = {}) => ({
      id,
      app: app,
      ownerId: 'user_a',
      teamId: null,
      folderId: null,
      title: `${Item} ${id}`,
      source: null,
      summary: { elements: 3, comments: 1, bytes: 10, empty: false },
      sharedVia: null,
      createdAt: 1,
      updatedAt: 2,
      trashedAt: null,
      ...over,
    });

    let calls: { method: string; path: string; search: string; body: string }[] = [];
    let routes: Record<string, () => Response> = {};

    beforeEach(() => {
      calls = [];
      routes = {};
      vi.stubGlobal('fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
        const req = new Request(input, init);
        const url = new URL(req.url);
        const path = url.pathname.replace('/api/index', '');
        calls.push({ method: req.method, path, search: url.search, body: await req.text() });
        const answer = routes[`${req.method} ${path}`];
        return answer ? answer() : Response.json({ error: 'not_found' }, { status: 404 });
      });
    });
    afterEach(() => {
      vi.unstubAllGlobals();
      vi.restoreAllMocks();
    });

    function ctx(
      method: string,
      path: string,
      opts: { body?: unknown; headers?: Record<string, string> } = {},
    ) {
      const url = new URL(`https://api.test${path}`);
      return {
        request: new Request(url, {
          method,
          headers: { 'Content-Type': 'application/json', ...opts.headers },
          ...(opts.body === undefined ? {} : { body: JSON.stringify(opts.body) }),
        }),
        env: ENV,
        url,
        segments: url.pathname.replace(/^\//, '').split('/'),
        accountUserId: null,
        verifiedUserId: 'user_a',
        accountEmail: null,
        resolveOwner: () => 'user_a',
        token: { id: 'tok1' },
        workbench: null,
        // Their own space among them, as a converted account's token has it: no list of teams shows it.
        teams: [
          { id: 'my_user_a', name: 'My Space', role: 'admin', own: true },
          { id: 'team1', name: Item, role: 'member' },
        ],
        bearer: null,
      } as unknown as ReachedContext;
    }

    describe('GET /api/items', () => {
      it("lists the caller's own items in one request a page, as item summaries", async () => {
        routes['GET /items'] = () =>
          Response.json({ items: [entry('A'), entry('B')], nextCursor: null });
        const res = await handleItemList(ctx('GET', `/api/${item}s`));
        expect(res.status).toBe(200);
        const rows = (
          await res.json<Record<string, { id: string; name: string; stats: unknown }[]>>()
        )[`${item}s`]!;
        expect(rows.map((p) => [p.id, p.name])).toEqual([
          ['A', `${Item} A`],
          ['B', `${Item} B`],
        ]);
        expect(rows[0]!.stats).toMatchObject({ elements: 3, comments: 1 });
        expect(calls).toHaveLength(1);
        expect(calls[0]!.search).toContain(`app=${app}`);
        expect(calls[0]!.search).toContain('team=personal');
      });

      it('reads at most five pages', async () => {
        routes['GET /items'] = () => Response.json({ items: [entry('A')], nextCursor: 'more' });
        await handleItemList(ctx('GET', `/api/${item}s`));
        expect(calls).toHaveLength(5);
      });

      it("answers the index's refusal as its own, and 503 when the index cannot be reached", async () => {
        routes['GET /items'] = () => Response.json({ error: 'forbidden' }, { status: 403 });
        expect((await handleItemList(ctx('GET', `/api/${item}s`))).status).toBe(403);
        vi.stubGlobal('fetch', async () => {
          throw new Error('down');
        });
        vi.spyOn(console, 'error').mockImplementation(() => {});
        expect((await handleItemList(ctx('GET', `/api/${item}s`))).status).toBe(503);
      });
    });

    describe('the index doors on one item', () => {
      if (!keepsImages) {
        it('takes an item offline for good, not to the Trash', async () => {
          routes['DELETE /items/P'] = () => new Response(null, { status: 204 });
          const res = await handleItemIndexRoutes(
            ctx('DELETE', `/api/${item}s/P`, { headers: { [`X-${Item}-Conversion`]: 'offline' } }),
          );
          expect(res!.status).toBe(204);
          // Its 204 carries the CORS headers every other answer does, so a cross-origin caller can read it.
          expect(res!.headers.get('Access-Control-Allow-Origin')).toBe('*');
          expect(calls.map((c) => c.search)).toEqual(['?permanent=true&reason=offline']);
        });
      }

      it('trashes, and deletes for good on ?permanent=1', async () => {
        routes['DELETE /items/P'] = () => new Response(null, { status: 204 });
        const trashed = (await handleItemIndexRoutes(ctx('DELETE', `/api/${item}s/P`)))!;
        expect(trashed.status).toBe(204);
        expect(trashed.headers.get('Access-Control-Allow-Origin')).toBe('*');
        expect(
          (await handleItemIndexRoutes(ctx('DELETE', `/api/${item}s/P?permanent=1`)))!.status,
        ).toBe(204);
        expect(calls.map((c) => c.search)).toEqual(['?from=live', '?permanent=true']);
      });

      it('mints a share link with its level, expiry and tab', async () => {
        routes['POST /items/P/share'] = () =>
          Response.json(
            {
              link: {
                code: 'CODE2345',
                itemId: 'P',
                level: linkRole,
                tabId: 't1',
                expiry: 'week',
                expiresAt: 9,
                createdAt: 1,
              },
            },
            { status: 201 },
          );
        const res = await handleItemIndexRoutes(
          ctx('POST', `/api/${item}s/P/share`, {
            body: { role: linkRole, expiry: 'week', tabId: 't1' },
          }),
        );
        expect(res!.status).toBe(201);
        expect(await res!.json()).toEqual({
          link: {
            code: 'CODE2345',
            [`${item}Id`]: 'P',
            role: linkRole,
            createdAt: 1,
            expiry: 'week',
            expiresAt: 9,
            tabId: 't1',
            ...linkFields,
          },
        });
        expect(JSON.parse(calls[0]!.body)).toEqual({
          level: linkRole,
          expiry: 'week',
          tabId: 't1',
        });
      });

      it('reads a link whose level it does not know as the least one', async () => {
        for (const level of ['owner', 'admin', '']) {
          routes['POST /items/P/share'] = () =>
            Response.json({ link: { code: 'CODE2345', itemId: 'P', level, tabId: null } });
          const res = await handleItemIndexRoutes(
            ctx('POST', `/api/${item}s/P/share`, { body: { role: linkRole } }),
          );
          expect(await res!.json()).toMatchObject({ link: { role: 'view' } });
        }
      });

      // A role, expiry or tab it can't read is refused, never dropped to the index's default (an Editor link that never
      // expires, to every tab): one-explorer-contracts.md "Sharing and access".
      if (refusesShareBody) {
        it('refuses a share body it cannot read, without asking the index', async () => {
          for (const [body, error] of [
            [{ role: 'viewer' }, 'invalid_level'],
            [{ role: 'view', expiry: 7 }, 'invalid_expiry'],
            [{ role: 'view', tabId: 5 }, 'invalid_tab'],
          ] as const) {
            const res = await handleItemIndexRoutes(ctx('POST', `/api/${item}s/P/share`, { body }));
            expect(res!.status).toBe(400);
            expect(await res!.json()).toEqual({ error });
          }
          expect(calls).toEqual([]);
        });
      }

      it('copies, the copy being the caller own', async () => {
        routes['POST /items/P/copy'] = () =>
          Response.json({ item: entry('C', { title: 'Copy' }) }, { status: 201 });
        const res = await handleItemIndexRoutes(
          ctx('POST', `/api/${item}s/P/copy`, { body: { name: 'Copy' } }),
        );
        expect(res!.status).toBe(201);
        expect((await res!.json<Record<string, { id: string }>>())[item]!.id).toBe('C');
      });

      it('leaves every other item route to the item', async () => {
        expect(await handleItemIndexRoutes(ctx('GET', `/api/${item}s/P`))).toBeNull();
        expect(await handleItemIndexRoutes(ctx('PUT', `/api/${item}s/P/tabs/t1`))).toBeNull();
        expect(calls).toEqual([]);
      });
    });

    describe('the Trash, folders, teams and links', () => {
      it('lists the Trash with each item purge date and its team name', async () => {
        routes['GET /trash'] = () =>
          Response.json({
            items: [entry('T', { teamId: 'team1', trashedAt: 1000, trashReason: 'deleted' })],
            nextCursor: null,
          });
        const res = await handleTrash(ctx('GET', '/api/trash'));
        const { trash } = await res.json<{
          trash: { id: string; teamName: string; purgeAt: number }[];
        }>();
        expect(trash[0]).toMatchObject({ id: 'T', teamName: Item, trashedAt: 1000 });
        expect(trash[0]!.purgeAt).toBeGreaterThan(1000);
      });

      it('restores, and refuses what it does not route without asking the index', async () => {
        routes['POST /items/T/restore'] = () => Response.json({ item: entry('T') });
        expect((await handleTrash(ctx('POST', '/api/trash/T/restore'))).status).toBe(200);
        calls = [];
        expect((await handleTrash(ctx('PUT', '/api/trash/T'))).status).toBe(404);
        expect(calls).toEqual([]);
      });

      it('deletes a trashed item for good, answering 204 with the CORS headers', async () => {
        routes['DELETE /items/T'] = () => new Response(null, { status: 204 });
        const res = await handleTrash(ctx('DELETE', '/api/trash/T'));
        expect(res.status).toBe(204);
        expect(res.headers.get('Access-Control-Allow-Origin')).toBe('*');
        expect(calls.map((c) => c.search)).toEqual(['?permanent=true&from=trash']);
      });

      it('asks the index to act only on what is in the Trash, and passes its 409 on for a live one', async () => {
        const notTrashed = () => Response.json({ error: 'not_trashed' }, { status: 409 });
        routes['POST /items/L/restore'] = notTrashed;
        routes['DELETE /items/L'] = notTrashed;
        const restored = await handleTrash(ctx('POST', '/api/trash/L/restore'));
        expect(restored.status).toBe(409);
        expect(await restored.json()).toEqual({ error: 'not_trashed' });
        const purged = await handleTrash(ctx('DELETE', '/api/trash/L'));
        expect(purged.status).toBe(409);
        expect(await purged.json()).toEqual({ error: 'not_trashed' });
        expect(calls.map((c) => `${c.method} ${c.search}`)).toEqual([
          'POST ?from=trash',
          'DELETE ?permanent=true&from=trash',
        ]);
      });

      it("lists the caller's folders, and its teams from its token", async () => {
        routes['GET /folders'] = () =>
          Response.json({
            folders: [
              {
                id: 'f1',
                ownerId: 'user_a',
                parentId: null,
                teamId: null,
                name: 'Q3',
                createdAt: 1,
                updatedAt: 1,
              },
            ],
            nextCursor: null,
          });
        const folders = await handleFolders(ctx('GET', '/api/folders'));
        expect((await folders.json<{ folders: { name: string }[] }>()).folders[0]!.name).toBe('Q3');
        // The CLI's `folder create`: made at the index as the caller.
        routes['POST /folders'] = () =>
          Response.json(
            {
              folder: {
                id: 'f2',
                ownerId: 'user_a',
                parentId: 'f1',
                teamId: null,
                name: 'Q4',
                createdAt: 3,
                updatedAt: 3,
              },
            },
            { status: 201 },
          );
        const made = await handleFolders(
          ctx('POST', '/api/folders', { body: { id: 'f2', name: 'Q4', parentId: 'f1' } }),
        );
        expect(made.status).toBe(201);
        expect(
          (await made.json<{ folder: { id: string; parentId: string } }>()).folder,
        ).toMatchObject({
          id: 'f2',
          parentId: 'f1',
        });
        expect(JSON.parse(calls.find((c) => c.method === 'POST')!.body)).toEqual({
          id: 'f2',
          name: 'Q4',
          parentId: 'f1',
        });
        const teams = await handleTeams(ctx('GET', '/api/teams'));
        expect((await teams.json<{ teams: unknown[] }>()).teams).toEqual([
          expect.objectContaining({ id: 'team1', name: Item, myRole: 'member' }),
        ]);
        // Named by its id, it is theirs to list like any other.
        routes['GET /items'] = () => Response.json({ items: [entry('A')], nextCursor: null });
        expect((await handleTeams(ctx('GET', '/api/teams/my_user_a/library'))).status).toBe(200);
        expect((await handleTeams(ctx('GET', '/api/teams/other/library'))).status).toBe(404);
      });

      it('answers index_unavailable for a share code on a deployment without an index', async () => {
        const c = ctx('GET', '/api/share/CODE2345');
        const res = await handleShare({
          ...c,
          env: { ...c.env, INDEX_ORIGIN: undefined },
        });
        expect(res.status).toBe(503);
        expect(await res.json()).toEqual({ error: 'index_unavailable' });
      });

      if (!roomAnswersShare) {
        it('resolves a share code to what it opens', async () => {
          routes['GET /share/CODE2345'] = () =>
            Response.json({ item: entry('P'), level: 'view', tabId: null });
          const res = await handleShare(ctx('GET', '/api/share/CODE2345'));
          expect(await res.json()).toEqual({
            [item]: { id: 'P', name: `${Item} P` },
            role: 'view',
            tabId: null,
          });
        });
      }

      // livesites embeds other apps' files and takes no site link of its own.
      it.runIf(app !== 'livesites' && !roomAnswersShare)(
        'opens a website’s link as a visit',
        async () => {
          routes['GET /share/CODE2345'] = () =>
            Response.json({ item: entry('P'), level: 'view', tabId: null, siteId: 's1' });
          const res = await handleShare(ctx('GET', '/api/share/CODE2345'));
          expect(await res.json()).toMatchObject({ role: 'view', community: SITE_VISIT });
        },
      );
    });
  });
}
