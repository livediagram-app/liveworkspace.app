import { communityKit, AUTHOR } from '@liveworkspace/api-core/testing/community-kit';
import { describeCommunity } from '@liveworkspace/api-core/testing/community-suite';
import { describe, expect, it, vi } from 'vitest';

import { designRoom } from '../design-client';
import { ACCOUNTS_ENV, fakeAccounts } from '../test-accounts';
import { sqliteD1, testIndexFor, TEST_GRANT_HOOK } from '../test-sqlite-d1';
import { communityServiceFor } from '../test-community-service';
import type { DesignEnv, Env } from '../types';

// The drawings are the renderer's; whether the first page has something to show stays real.
vi.mock('../thumbnail', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../thumbnail')>()),
  renderTabSvg: vi.fn(async () => '<svg/>'),
  drawDesign: vi.fn(async () => '<svg/>'),
}));
vi.mock('../index-service', async (importOriginal) => {
  const { withTestIndex } = await import('@liveworkspace/api-core/testing/community-kit');
  return withTestIndex(
    await importOriginal<typeof import('../index-service')>(),
    () => TEST_GRANT_HOOK,
  );
});

import { checkCommunityPost } from '../design-room/community-post';
import { readDesignMeta } from '../design-room/design-content';
import { photoBlobKey, recordBlobs } from '../db/photo-blobs';
import { makeTestRouteContext } from './test-route-context';
import { handleCommunityOwnerRoutes } from './community-owner-routes';
import { handleCommunity } from './community';
import { handleShare } from './share';
import { handleCapabilities } from './capabilities';
import { handleDesigns } from './designs';

// The design's first tab as one 3D model page holding `parts` boxes (docs/specs/032-model/model-pages.md).
function setFirstModel(designId: string, parts: number) {
  const data = {
    elements: [],
    pages: [{ id: 'p1', orientation: 'landscape', kind: 'model', size: 'model' }],
    models: {
      p1: {
        parts: Array.from({ length: parts }, (_, i) => ({
          id: `b${i}`,
          shape: 'box',
          size: [20, 20, 20],
          at: [i * 30, 0, 0],
          colour: '#3b82f6',
        })),
      },
    },
  };
  setTab(designId, data);
}

// The design's first tab as one photo page and no elements, its picture holding `layers` pixel layers
// (docs/specs/031-photo/photo-pages.md "A photo page").
function setFirstPhoto(designId: string, layers: number) {
  const data = {
    elements: [],
    pages: [
      {
        id: 'p1',
        orientation: 'landscape',
        kind: 'photo',
        size: 'photo',
        fit: { width: 400, height: 300 },
      },
    ],
    photos: {
      p1: {
        width: 400,
        height: 300,
        layers: Array.from({ length: layers }, (_, i) => ({
          id: `ly-0000000${i}`,
          name: 'Photo',
          layerKind: 'pixel',
          pixels: { tiles: {} },
        })),
      },
    },
  };
  setTab(designId, data);
}

const kit = communityKit({
  item: 'design',
  noun: 'design',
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
  handleItems: handleDesigns,
  handleCommunity,
  handleCommunityOwnerRoutes,
  handleShare,
  handleCapabilities,
  check: async (env, id) => {
    const store = env as Env & DesignEnv;
    await checkCommunityPost(store, id, await readDesignMeta(store, id), Date.now());
  },
  exportImage: (env, id, query) => designRoom(env, id).exportImage(query as never),
  storeBinding: 'DESIGN_DB',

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
    title: 'Harbour logo',
    description: 'A mark for a seaside cafe, in three colourways.',
    category: 'branding',
    tags: ['Branding'],
    anonymous: false,
  },
});
const { body, community, now, publish, setTab, visitor } = kit;

describeCommunity(kit, {
  app: 'livedesign',
  strangeCategory: 'architecture',
  pages: true,
  readsFirstTab: true,
  sharesWhole: false,
  components: true,
  drawItem: null,
  tabRender: null,
});

describe('owner routes', () => {
  // A photo is something to show on a photo page that holds no element (docs/specs/025-community/community.md
  // "Publishing"); an empty picture is not.
  it('publishes a first page that holds a photo and nothing else, and refuses an empty picture', async () => {
    setFirstPhoto('d1', 0);
    const blank = await community('PUT', { body });
    expect([blank.status, await blank.json()]).toEqual([409, { error: 'empty_document' }]);
    setFirstPhoto('d1', 1);
    expect((await community('PUT', { body })).status).toBe(201);
  });

  it('publishes a first model page with a part, and refuses an empty plate', async () => {
    setFirstModel('d1', 0);
    expect((await community('PUT', { body })).status).toBe(409);
    setFirstModel('d1', 2);
    expect((await community('PUT', { body })).status).toBe(201);
  });
});

describe('keeping in step', () => {
  it('marks the listed design Public in what it tells the index', async () => {
    await publish();
    const listed = now.db.sql
      .prepare('SELECT COUNT(*) AS n FROM community_post WHERE hidden_at IS NULL')
      .get();
    expect(listed).toEqual({ n: 1 });
    const summary = await import('../design-room/design-outbox').then((m) =>
      m.itemSummaryOf({ elements: 1, communityListed: true } as never),
    );
    expect(summary).toMatchObject({ public: true });
  });
});

describe('the community link', () => {
  // A photo's pixels are the design's content; writing them is not a Viewer's.
  it("reads a photo's pixels, and nothing it would write", async () => {
    const blobId = 'abcdefghijklmnopqrstuv';
    const stored = new Map([[photoBlobKey(blobId), new Uint8Array([1, 2, 3])]]);
    now.env.PHOTO_BLOBS = {
      get: async (key: string) =>
        stored.has(key) ? { body: stored.get(key), httpMetadata: {} } : null,
      put: async () => {},
    } as never;
    await recordBlobs(now.env as Env & DesignEnv, 'd1', 'tab-d1', [
      { id: blobId, type: 'image/png', size: 3 },
    ]);
    const post = await publish();
    const read = await visitor(
      'GET',
      `/api/designs/d1/tabs/tab-d1/photo-blobs/${blobId}`,
      post.shareCode,
    );
    expect(read.status).toBe(200);
    expect(read.headers.get('Content-Type')).toBe('image/png');
    const upload = await visitor('POST', '/api/designs/d1/tabs/tab-d1/photo-blobs', post.shareCode);
    expect(upload.status).toBe(403);
  });
});
