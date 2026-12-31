import { communityKit, AUTHOR } from '@liveworkspace/api-core/testing/community-kit';
import { describeCommunity } from '@liveworkspace/api-core/testing/community-suite';
import { describe, expect, it, vi } from 'vitest';

import { siteRoom } from '../site-client';
import { ACCOUNTS_ENV, fakeAccounts } from '../test-accounts';
import { sqliteD1, testIndexFor, TEST_GRANT_HOOK } from '../test-sqlite-d1';
import { communityServiceFor } from '../test-community-service';
import type { SiteEnv, Env } from '../types';

// The drawings are the renderer's; whether the first page has something to show stays real.
vi.mock('../thumbnail', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../thumbnail')>()),
  renderTabSvg: vi.fn(async () => '<svg/>'),
  drawSite: vi.fn(async () => '<svg/>'),
}));
vi.mock('../index-service', async (importOriginal) => {
  const { withTestIndex } = await import('@liveworkspace/api-core/testing/community-kit');
  return withTestIndex(
    await importOriginal<typeof import('../index-service')>(),
    () => TEST_GRANT_HOOK,
  );
});

import { checkCommunityPost } from '../site-room/community-post';
import { readSiteMeta } from '../site-room/site-content';
import { makeTestRouteContext } from './test-route-context';
import { handleCommunityOwnerRoutes } from './community-owner-routes';
import { handleCommunity } from './community';
import { handleShare } from './share';
import { handleCapabilities } from './capabilities';
import { handleSites } from './sites';

const kit = communityKit({
  item: 'site',
  noun: 'site',
  open: () => {
    const db = sqliteD1({ ...ACCOUNTS_ENV });
    const accounts = fakeAccounts();
    vi.stubGlobal('fetch', accounts.fetch);
    accounts.profiles.set(AUTHOR, { name: 'Ada', color: '#f97316', createdAt: 1, updatedAt: 1 });
    return { db, env: db.env };
  },
  service: communityServiceFor,
  testIndexFor,
  makeTestRouteContext,
  handleItems: handleSites,
  handleCommunity,
  handleCommunityOwnerRoutes,
  handleShare,
  handleCapabilities,
  check: async (env, id) => {
    const store = env as Env & SiteEnv;
    await checkCommunityPost(store, id, await readSiteMeta(store, id), Date.now());
  },
  exportImage: (env, id, query) => siteRoom(env, id).exportImage(query as never),
  storeBinding: 'SITE_DB',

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
    title: 'Harbour Studio site',
    description: 'A portfolio site for a seaside design studio.',
    category: 'portfolio',
    tags: ['Portfolio'],
    anonymous: false,
  },
});
const { now, publish } = kit;

describeCommunity(kit, {
  app: 'livesites',
  strangeCategory: 'architecture',
  pages: true,
  readsFirstTab: true,
  sharesWhole: false,
  components: true,
  drawItem: null,
  tabRender: null,
});

describe('keeping in step', () => {
  it('marks the listed design Public in what it tells the index', async () => {
    await publish();
    const listed = now.db.sql
      .prepare('SELECT COUNT(*) AS n FROM community_post WHERE hidden_at IS NULL')
      .get();
    expect(listed).toEqual({ n: 1 });
    const summary = await import('../site-room/site-outbox').then((m) =>
      m.itemSummaryOf({ elements: 1, communityListed: true } as never),
    );
    expect(summary).toMatchObject({ public: true });
  });
});
