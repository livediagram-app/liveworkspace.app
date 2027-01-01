import { describeImageRoutes } from '@liveworkspace/api-core/testing/image-routes-suite';
import {
  describeImageUsage,
  describeUnusedImages,
} from '@liveworkspace/api-core/testing/image-usage-suite';
import { vi } from 'vitest';
import { mediaGuestOwner, ORIGINAL_NAME_MAX } from '@liveworkspace/media';
import { makeTestRouteContext } from './test-route-context';
import { sqliteD1 } from '../test-sqlite-d1';
import { mediaServiceFor } from '../test-media-service';
import { liveDoc } from '../db/test-image-fixtures';
import { upsertTab } from '../db/tabs';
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
  app: 'livehuddle',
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
  // livehuddle opens in no workbench.
  workbench: false,
};

describeImageRoutes({
  ...images,
  originalNameOf,
  ORIGINAL_NAME_MAX,
  toolNames: false,
  storedOwners: null,
});

describeImageUsage({ ...images, ownItemsOnly: true, drainOutbox: null });

describeUnusedImages(images);
