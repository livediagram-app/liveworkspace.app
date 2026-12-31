import { communityKit, AUTHOR } from '@liveworkspace/api-core/testing/community-kit';
import { describeCommunity } from '@liveworkspace/api-core/testing/community-suite';
import { describe, expect, it, vi } from 'vitest';

import { documentRoom } from '../document-client';
import { ACCOUNTS_ON, profileOf, stubAccounts } from '../test-accounts';
import { sqliteD1, testIndexFor, TEST_GRANT_HOOK } from '../test-sqlite-d1';
import { communityServiceFor } from '../test-community-service';
import type { DocumentEnv, Env } from '../types';

// The drawings are the renderer's; whether the first page has something to show stays real.
vi.mock('../thumbnail', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../thumbnail')>()),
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
import { makeTestRouteContext } from './test-route-context';
import { handleCommunityOwnerRoutes } from './community-owner-routes';
import { handleCommunity } from './community';
import { handleShare } from './share';
import { handleCapabilities } from './capabilities';
import { handleDocuments } from './documents';

const kit = communityKit({
  item: 'document',
  noun: 'document',
  open: () => {
    const db = sqliteD1({ ...ACCOUNTS_ON });
    stubAccounts().profiles.set(AUTHOR, profileOf(AUTHOR, 'Ada', '#f97316'));
    return { db, env: db.env };
  },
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

  element: (i, at) => ({
    id: `e${i}`,
    type: 'shape',
    shape: 'rectangle',
    x: at - 20,
    y: at - 20,
    width: 40,
    height: 40,
  }),
  body: {
    title: 'Quarterly report',
    description: 'How the quarter went, in four pages.',
    category: 'reports',
    tags: ['Finance'],
    anonymous: false,
  },
});
const { now, publish } = kit;

describeCommunity(kit, {
  app: 'livedocuments',
  strangeCategory: 'architecture',
  pages: true,
  readsFirstTab: true,
  sharesWhole: false,
  components: false,
  drawItem: null,
  tabRender: null,
});

describe('keeping in step', () => {
  it('marks the listed document Public in what it tells the index', async () => {
    await publish();
    const listed = now.db.sql
      .prepare('SELECT COUNT(*) AS n FROM community_post WHERE hidden_at IS NULL')
      .get();
    expect(listed).toEqual({ n: 1 });
    const summary = await import('../document-room/document-outbox').then((m) =>
      m.itemSummaryOf({ elements: 1, communityListed: true } as never),
    );
    expect(summary).toMatchObject({ public: true });
  });
});
