import { describeImageRoutes } from '@liveworkspace/api-core/testing/image-routes-suite';
import { describeImageClaims } from '@liveworkspace/api-core/testing/image-claims-suite';
import {
  describeImageUsage,
  describeUnusedImages,
} from '@liveworkspace/api-core/testing/image-usage-suite';
import { vi } from 'vitest';
import { mediaGuestOwner, ORIGINAL_NAME_MAX } from '@liveworkspace/media';
import { makeTestRouteContext } from './test-route-context';
import { sqliteD1 } from '../test-sqlite-d1';
import { mediaServiceFor } from '../test-media-service';
import { liveDesign } from '../db/test-image-fixtures';
import { upsertTab } from '../db/tabs';

// handleImages over the real media service (liveworkspace/docs/specs/006-media/media.md), in this process. The index's
// grant on a design and its lookup of items are stood in for.

const { resolveItemGrant, indexFor } = vi.hoisted(() => ({
  resolveItemGrant: vi.fn(),
  indexFor: vi.fn(),
}));
vi.mock('./design-grant', () => ({ resolveDesignGrant: resolveItemGrant }));
vi.mock('./index-adapters', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./index-adapters')>()),
  clientFor: indexFor,
}));

import { handleImages, originalNameOf } from './images';

const images = {
  item: 'design',
  app: 'livedesign',
  otherApp: 'livedocuments',
  room: 'DESIGN_ROOM',
  handleImages,
  makeTestRouteContext,
  sqliteD1,
  mediaServiceFor,
  mediaGuestOwner,
  startItem: liveDesign,
  upsertTab,
  resolveItemGrant,
  indexFor,
  // Whose an image is stays with the store, which each test starts anew.
  clearCaches: () => undefined,
  workbench: true,
};

describeImageRoutes({
  ...images,
  originalNameOf,
  ORIGINAL_NAME_MAX,
  toolNames: true,
  storedOwners: (sql) =>
    sql.prepare('SELECT image_id, owner_id FROM image_owners ORDER BY image_id').all(),
});

describeImageClaims(images);

describeImageUsage({ ...images, ownItemsOnly: false, drainOutbox: null });

describeUnusedImages(images);
