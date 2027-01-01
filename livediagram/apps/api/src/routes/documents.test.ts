import { describeItemRoute, itemRoute } from '@liveworkspace/api-core/testing/item-route-suite';
import { cpuBudgetMs, cpuNowMs } from '@liveworkspace/vitest-config/cpu-time';
import { describeItemDeckRoute } from '@liveworkspace/api-core/testing/item-deck-route-suite';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Env } from '../types';
import { sqliteD1, testShareLink, testTrash, type SqliteD1 } from '../test-sqlite-d1';
import { clearGrantCacheForTests, setGrantVerifierForTests } from '../index-service';
import type { GrantClaims } from '@liveworkspace/index-client';
import { collabKeyFor } from '@liveworkspace/api-kit/collab-key';

// The index as these doors call it: the canvas's share links (a deleted tab's go with it), and the list.
const { index } = vi.hoisted(() => ({
  index: {
    links: [] as { code: string; tabId: string | null }[],
    revoked: [] as string[],
    items: [] as Record<string, unknown>[],
    queries: [] as unknown[],
    renames: [] as { id: string; input: unknown }[],
  },
}));
vi.mock('../index-service', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../index-service')>()),
  indexFor: () => ({
    listShareLinks: async () => ({ links: index.links, passwordSet: false }),
    revokeShareLink: async (code: string) => void index.revoked.push(code),
    updateItem: async (id: string, input: unknown) => {
      index.renames.push({ id, input });
      return { item: {} };
    },
    listItems: async (query: unknown) => {
      index.queries.push(query);
      return { items: index.items, nextCursor: null };
    },
  }),
}));

import { makeTestRouteContext } from './test-route-context';
import { handleDocuments } from './documents';
import { handleDocumentList } from './document-index-routes';

const route = {
  item: 'document',
  sqliteD1,
  makeTestRouteContext,
  handleItems: handleDocuments,
  shareLink: (
    db: SqliteD1,
    item: string,
    code: string,
    level: 'view' | 'participate' | 'edit',
    tabId?: string,
  ) => testShareLink(db, item, code, level, tabId),
  shape: 'square',
};

describeItemRoute({
  cpu: { cpuBudgetMs, cpuNowMs },
  ...route,
  tabKind: 'diagram',
  trashedGrants: false,
  unnamedOwnerStarts: true,
});

describeItemDeckRoute({
  ...route,
  app: 'livediagram',
  testTrash,
  handleItemList: handleDocumentList,
  index,
});

const { box, call, seeded, read } = itemRoute(route);

// /api/documents/<id> on the index's grants (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Grants"): a document answers
// whoever holds a grant on it, as the grant says (level, tab), and answers anyone else as missing. Real SQLite
// (test-sqlite-d1.ts), whose stand-in index grants as the real one does: the owner and the document's team edit, a
// share link grants its level on its tab.

type Opts = Parameters<typeof makeTestRouteContext>[2];

beforeEach(() => {
  index.links = [];
  index.revoked = [];
  index.items = [];
  index.renames = [];
});

describe('a create', () => {
  // Work Tracker 817 (docs/specs/013-workspace/share-roles.md "A new document keeps only its creator's entries").
  describe("keeps only its creator's entries", () => {
    const OLD = '6f2c1d3e-9a7b-4c5d-8e1f-0a2b3c4d5e6f';
    const created = async (by: string, opts: Opts = {}) => {
      const card = {
        ...box('card'),
        shape: 'estimate',
        responses: [
          { participantId: by, value: '8', at: 1 },
          { participantId: OLD, value: '5', at: 1 },
          { participantId: 'b'.repeat(32), value: '1', at: 1 },
        ],
        commentThread: {
          resolved: false,
          comments: [
            {
              id: 'c1',
              text: 'hi',
              createdAt: 1,
              authorName: 'Me',
              authorColor: '#f00',
              reactions: [
                { emoji: 'heart', by: 'b'.repeat(32), name: 'Ana' },
                { emoji: 'heart', by, name: 'Me' },
                { emoji: 'laugh', by: OLD, name: 'Me' },
              ],
            },
          ],
        },
      };
      const db = sqliteD1();
      const res = await call(db, 'POST', '/api/documents', {
        ...opts,
        body: { id: 'N', name: 'New', tabs: [{ id: 't1', name: 'T', elements: [card] }] },
      });
      expect(res.status).toBe(201);
      const tab = await call(db, 'GET', '/api/documents/N/tabs/t1');
      const el = (
        await tab.json<{
          tab: {
            elements: {
              responses?: { participantId: string }[];
              commentThread: { comments: { reactions?: { by: string }[] }[] };
            }[];
          };
        }>()
      ).tab.elements[0]!;
      return {
        answers: el.responses?.map((r) => r.participantId),
        reactions: el.commentThread.comments[0]!.reactions?.map((r) => r.by),
      };
    };

    it("drops another person's reaction and answer, and keeps the creator's and an offline canvas's own", async () => {
      const mine = await collabKeyFor('owner');
      const info = vi.spyOn(console, 'info');
      expect(await created(mine)).toEqual({ answers: [mine, OLD], reactions: [mine, OLD] });
      expect(info).toHaveBeenCalledWith('[whole-tab-lock] locked', {
        documentId: 'N',
        tabId: 't1',
        write: 'create',
      });
    });

    it("lets an agent's token create keep no collab key's entry", async () => {
      const token = { id: 'tok1', readOnly: false, name: 'CI' };
      const mine = await collabKeyFor('owner');
      expect(await created(mine, { token })).toEqual({ answers: [OLD], reactions: [OLD] });
    });
  });
});

// Work Tracker #690: a rename through the API reaches the index's title, as the editor's own rename does. An API
// token's (an API client, `docs/specs/015-api/api.md`) is sent by the worker; a browser's bearer is the editor's,
// which renames at the index itself (editor lib/api/documents.ts renameInIndex), so the worker sends nothing.
describe('a rename through the API', () => {
  const token = { id: 'tok1', readOnly: false, name: 'CI' };
  // The worker's side of the request (forwardToDocument): no canvas tables of its own, the canvas's Durable Object
  // reached through DOCUMENT_ROOM, the index's grant sent as the editor sends it.
  const grantClaims = {
    item: 'P',
    sub: 'owner',
    level: 'edit',
    tab: null,
    team: null,
    owner: 'owner',
    exp: 9e9,
  };
  beforeEach(() => {
    clearGrantCacheForTests();
    setGrantVerifierForTests(async (t: string) =>
      t === 'G.P' ? (grantClaims as unknown as GrantClaims) : null,
    );
  });
  const rename = async (db: SqliteD1, name: string, opts: Opts = {}) => {
    const waits: Promise<unknown>[] = [];
    const ctx = makeTestRouteContext('PUT', '/api/documents/P', {
      owner: 'owner',
      body: { name },
      headers: { 'X-Index-Grant': 'G.P' },
      waitUntil: (p) => void waits.push(p),
      ...opts,
    });
    const res = await handleDocuments({
      ...ctx,
      env: { DOCUMENT_ROOM: (db.env as unknown as Env).DOCUMENT_ROOM } as unknown as Env,
    });
    await Promise.all(waits);
    return res;
  };

  it("sends an API token's rename to the index as the item's title", async () => {
    const db = await seeded();
    const res = await rename(db, '  Roadmap 2027 ', { token, verifiedUserId: 'owner' });
    expect(res.status).toBe(200);
    expect(index.renames).toEqual([{ id: 'P', input: { title: 'Roadmap 2027' } }]);
    expect((await read(await call(db, 'GET', '/api/documents/P'))).name).toBe('Roadmap 2027');
  });

  it("leaves the editor's rename to the editor, and sends nothing for a refused one", async () => {
    const db = await seeded();
    expect((await rename(db, 'Plans')).status).toBe(200);
    expect((await read(await call(db, 'GET', '/api/documents/P'))).name).toBe('Plans');
    // An empty name is refused by the canvas: the index hears nothing either.
    expect((await rename(db, '', { token, verifiedUserId: 'owner' })).status).toBe(400);
    expect(index.renames).toEqual([]);
  });
});

describe('a tab-scoped visitor', () => {
  const visitor = { owner: 'visitor-1', headers: { 'X-Share-Code': 'SCOPED23' } };

  // docs/specs/013-workspace/tab-scoped-share-links.md "Enforcement": every door answers a request about another
  // tab 404, as if it did not exist (no existence leak); one below the door's level on its own tab, 403.
  it('is told 404 by every write door about another tab, and 403 below the level on its own', async () => {
    const db = await seeded();
    testShareLink(db, 'P', 'SCOPED23', 'edit', 't2');
    testShareLink(db, 'P', 'VIEWER23', 'view', 't2');
    const viewer = { owner: 'visitor-2', headers: { 'X-Share-Code': 'VIEWER23' } };
    const doors = [
      ['DELETE', '/api/documents/P/tabs/t1', undefined],
      ['PUT', '/api/documents/P/tabs/t1/name', { name: 'Hijack' }],
      ['POST', '/api/documents/P/tabs/t1/qa', { elementId: 'b', action: { type: 'clear' } }],
      [
        'POST',
        '/api/documents/P/tabs/t1/qa',
        { elementId: 'b', action: { type: 'add', id: 'n1', text: 'Q' } },
      ],
      ['POST', '/api/documents/P/tabs/t1/changesets', { operations: [] }],
    ] as const;
    for (const [method, path, body] of doors) {
      expect((await call(db, method, path, { ...visitor, body })).status, `${method} ${path}`).toBe(
        404,
      );
    }
    const own = await call(db, 'PUT', '/api/documents/P/tabs/t2', {
      ...viewer,
      body: { id: 't2', name: 'Roadmap', elements: [] },
    });
    expect(own.status).toBe(403);
    const clear = await call(db, 'POST', '/api/documents/P/tabs/t2/qa', {
      ...viewer,
      body: { elementId: 'b', action: { type: 'clear' } },
    });
    expect(clear.status).toBe(403);
    expect(db.sql.prepare("SELECT name FROM tabs WHERE id = 't1'").get()).toEqual({
      name: 'Pricing',
    });
  });
});

// GET /api/documents: the MCP server's and the CLI's list, the index's items in the shape they have always read.
describe('the document list', () => {
  it('searches mine and every joined team at the index, one page, when asked, and refuses a bad ask', async () => {
    const db = sqliteD1();
    const list = (path: string) =>
      handleDocumentList(makeTestRouteContext('GET', path, { env: db.env, owner: 'owner' }));
    index.queries = [];
    expect((await list('/api/documents?team=all&q=road&limit=20')).status).toBe(200);
    expect(index.queries).toEqual([{ app: 'livediagram', q: 'road', limit: 20 }]);
    const refused = await list('/api/documents?limit=500');
    expect(refused.status).toBe(400);
    expect(await refused.json()).toEqual({ error: 'invalid_query' });
  });
});
