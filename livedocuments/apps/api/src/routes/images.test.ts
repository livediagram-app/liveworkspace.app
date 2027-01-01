import { imageRoutes, tabWith } from '@liveworkspace/api-core/testing/image-routes-kit';
import { describeImageRoutes } from '@liveworkspace/api-core/testing/image-routes-suite';
import {
  describeImageUsage,
  describeUnusedImages,
} from '@liveworkspace/api-core/testing/image-usage-suite';
import { describe, expect, it, vi } from 'vitest';
import { mediaGuestOwner, ORIGINAL_NAME_MAX } from '@liveworkspace/media';
import { makeTestRouteContext } from './test-route-context';
import { sqliteD1 } from '../test-sqlite-d1';
import { mediaServiceFor } from '../test-media-service';
import { liveDoc } from '../db/test-image-fixtures';
import { upsertTab } from '../db/tabs';
import { drainOutbox } from '../document-room/document-outbox';
import { clearMediaOwnersForTests } from '../media';
import { clearImageGrantCachesForTests } from '../db/image-grants';

// handleImages over the real media service (liveworkspace/docs/specs/006-media/media.md), in this process. The index's
// grant on a document and its lookup of items are stood in for.

const { resolveItemGrant, indexFor } = vi.hoisted(() => ({
  resolveItemGrant: vi.fn(),
  indexFor: vi.fn(),
}));
vi.mock('./document-grant', () => ({ resolveDocumentGrant: resolveItemGrant }));
vi.mock('../index-service', async (original) => ({
  ...(await original<typeof import('../index-service')>()),
  indexFor,
}));

import { handleImages, originalNameOf } from './images';

const images = {
  item: 'document',
  app: 'livedocuments',
  otherApp: 'livediagram',
  room: 'DOCUMENT_ROOM',
  handleImages,
  makeTestRouteContext,
  sqliteD1,
  mediaServiceFor,
  mediaGuestOwner,
  startItem: liveDoc,
  upsertTab,
  resolveItemGrant,
  indexFor,
  clearCaches: () => {
    clearMediaOwnersForTests();
    clearImageGrantCachesForTests();
  },
  workbench: true,
};

describeImageRoutes({
  ...images,
  originalNameOf,
  ORIGINAL_NAME_MAX,
  toolNames: true,
  storedOwners: null,
});

describeImageUsage({ ...images, ownItemsOnly: true, drainOutbox: drainOutbox });

describeUnusedImages(images);

describe('GET /api/images/unused, with tab versions', () => {
  const { db, call, mediaImages, placedIn } = imageRoutes(images);
  // The same for a kept version of one of its tabs (docs/specs/006-document/version-history.md "Pictures a version
  // holds"): restoring it would bring the picture back broken.
  it('keeps a picture only a kept version of one of its tabs holds', async () => {
    mediaImages('user_ada', ['free', 'versioned']);
    await placedIn('d1', 'user_ada', 't1');
    db()
      .sql.prepare(
        `INSERT INTO tab_versions (id, tab_id, rev, kind, tab_name, data, bytes, element_count, saved_at, created_at)
           VALUES ('v1', 't1', 1, 'idle', 't1', ?, 1, 1, 1, 1)`,
      )
      .run(JSON.stringify(tabWith('t1', 'versioned')));
    const res = await call('GET', '/api/images/unused?d=d1&ids=free,versioned', {
      accountUserId: 'user_ada',
    });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ unused: ['free'] });
  });
});
