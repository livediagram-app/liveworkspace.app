import { imageRoutes } from '@liveworkspace/api-core/testing/image-routes-kit';
import { describeImageRoutes } from '@liveworkspace/api-core/testing/image-routes-suite';
import { describeImageClaims } from '@liveworkspace/api-core/testing/image-claims-suite';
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
import { clearMediaOwnersForTests, mediaClient, mediaOwner } from '../media';
import { clearImageGrantCachesForTests } from '../db/image-grants';
import type { Env } from '../types';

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
  app: 'livediagram',
  otherApp: 'livedocuments',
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

describeImageClaims(images);

describeImageUsage({ ...images, ownItemsOnly: true, drainOutbox: null });

describeUnusedImages(images);

describe('the byte read of a PDF', () => {
  const { db, call } = imageRoutes(images);
  it("serves the owner's PDF (an email brought it) as a sandboxed download, never as this origin's page", async () => {
    // A PDF reaches a gallery only through liveplanner's Email to Board; the owner's read here is any image's
    // (liveworkspace/docs/specs/006-media/media.md "PDFs": never active content wherever an app passes it on).
    const pdf = new TextEncoder().encode('%PDF-1.7\n%%EOF\n');
    const stored = await mediaClient(db().env as Env)!.upload({
      owner: await mediaOwner('user_ada'),
      bytes: pdf.buffer,
      contentType: 'application/pdf',
      byteSize: pdf.byteLength,
      width: 0,
      height: 0,
    });
    if (!stored.ok) throw new Error(`upload answered ${stored.status}`);
    const res = await call('GET', `/api/images/${stored.value.image.id}`);
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toBe('application/pdf');
    expect(res.headers.get('Content-Disposition')).toBe('attachment');
    expect(res.headers.get('Content-Security-Policy')).toBe('sandbox');
    expect(res.headers.get('X-Content-Type-Options')).toBe('nosniff');
  });
});
