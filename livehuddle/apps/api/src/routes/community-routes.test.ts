import { communityKit, AUTHOR } from '@liveworkspace/api-core/testing/community-kit';
import { describeCommunity } from '@liveworkspace/api-core/testing/community-suite';
import { describe, expect, it, vi } from 'vitest';

import { documentRoom } from '../document-client';
import { accountsServiceFor } from '../test-accounts-service';
import { sqliteD1, testIndexFor, TEST_GRANT_HOOK } from '../test-sqlite-d1';
import { communityServiceFor } from '../test-community-service';
import type { DocumentEnv, Env } from '../types';

vi.mock('../thumbnail', () => ({
  renderTabSvg: vi.fn(async () => '<svg/>'),
  drawDocument: vi.fn(async () => '<svg/>'),
}));
vi.mock('../index-service', async (importOriginal) => {
  const { withTestIndex } = await import('@liveworkspace/api-core/testing/community-kit');
  return withTestIndex(
    await importOriginal<typeof import('../index-service')>(),
    () => TEST_GRANT_HOOK,
  );
});

import { checkCommunityPost } from '../document-room/community-post';
import { readDocumentMeta } from '../document-room/document-content';
import { answerDocumentRequest, type RouteIdentity } from '../document-room/document-route';
import { makeTestRouteContext } from './test-route-context';
import { handleCommunityOwnerRoutes } from './community-owner-routes';
import { handleCommunity } from './community';
import { handleShare } from './share';
import { handleCapabilities } from './capabilities';
import { handleDocuments } from './documents';
import { handleTabRender } from './tab-render-route';

// The room answers the Worker as the real one does, its Community post's link included (document-room.ts `route`).
function rooms(env: Env) {
  const namespace = env.DOCUMENT_ROOM;
  return {
    DOCUMENT_ROOM: {
      ...namespace,
      idFromName: (name: string) => namespace.idFromName(name),
      get: (id: DurableObjectId) => {
        const stub = namespace.get(id) as unknown as Record<
          string,
          (...args: unknown[]) => Promise<unknown>
        >;
        return {
          ...stub,
          route: async (documentId: string, request: Request, identity: RouteIdentity) =>
            answerDocumentRequest(
              env as never,
              request,
              identity,
              () => {},
              (await stub.community!(documentId)) as { code: string; open: boolean } | null,
            ),
        };
      },
    },
  };
}

const kit = communityKit({
  item: 'document',
  noun: 'canvas',
  open: () => {
    const db = sqliteD1();

    return { db, env: db.env };
  },
  people: (env) =>
    void accountsServiceFor(env).profiles.set(AUTHOR, {
      name: 'Ada',
      color: '#f97316',
      createdAt: 1,
    }),
  service: communityServiceFor,
  testIndexFor,
  makeTestRouteContext,
  handleItems: handleDocuments,
  handleCommunity,
  handleCommunityOwnerRoutes,
  handleShare,
  handleCapabilities,
  check: async (env, id) => {
    const store = env as Env & DocumentEnv;
    await checkCommunityPost(store, id, await readDocumentMeta(store, id), Date.now());
  },
  exportImage: (env, id, query) => documentRoom(env, id).exportImage(query as never),
  storeBinding: 'DOCUMENT_DB',
  rooms,
  element: (i) => ({ id: `e${i}`, type: 'shape' }),
  body: {
    title: 'Payments platform',
    description: 'How our payment services talk to each other.',
    category: 'office',
    tags: ['AWS'],
    anonymous: false,
  },
});
const { now, publish, visitor } = kit;

describeCommunity(kit, {
  app: 'livehuddle',
  strangeCategory: 'cats',
  pages: false,
  readsFirstTab: false,
  sharesWhole: true,
  components: false,
  drawItem: null,
  tabRender: handleTabRender,
});

describe('what a community link reveals', () => {
  it("names nobody on a Space's pieces, nor reads out the presenter's notes", async () => {
    const post = await publish();
    const tab = JSON.stringify({
      elements: [
        { id: 's1', type: 'sticky', x: 0, y: 0, width: 80, height: 80, addedBy: 'adder-of-jo' },
        {
          id: 'b1',
          type: 'shape',
          shape: 'notice-board',
          x: 0,
          y: 0,
          width: 176,
          height: 128,
          noticeNotes: [{ id: 'n1', text: 'Lunch', author: 'Jo Bloggs', by: AUTHOR, at: 1 }],
          arcadeScores: [{ id: 'r1', name: 'Jo Bloggs', score: 9, ms: 1, by: AUTHOR, at: 1 }],
        },
      ],
    });
    now.db.sql
      .prepare("UPDATE tabs SET data = ?, element_count = 2, rev = rev + 1 WHERE id = 'tab-d1'")
      .run(tab);
    const deck = {
      decks: [
        { slides: [{ id: 'sl1', tabId: 'tab-d1', elementIds: ['b1'], notes: 'say the salary' }] },
      ],
    };
    now.db.sql
      .prepare("UPDATE document SET presentation = ? WHERE id = 'd1'")
      .run(JSON.stringify(deck));
    const read = await visitor('GET', '/api/documents/d1/tabs/tab-d1', post.shareCode);
    expect(read.status).toBe(200);
    const text = await read.text();
    expect(text).toContain('Lunch');
    for (const secret of ['Jo Bloggs', AUTHOR, 'adder-of-jo']) expect(text).not.toContain(secret);
    const doc = await (
      await visitor('GET', '/api/documents/d1', post.shareCode)
    ).json<{ document: { presentation: string } }>();
    expect(doc.document.presentation).toContain('sl1');
    expect(doc.document.presentation).not.toContain('salary');
  });
});
