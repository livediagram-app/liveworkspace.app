import type { Appearance } from '@livediagram/document';
import { createThumbnailCache } from '@liveworkspace/workbench/lib/thumbnail-cache';
import { apiFetchDocumentThumbnailUrl } from '@/lib/api-client';

export {
  THUMBNAIL_CACHE_MAX,
  type ThumbnailEntry,
} from '@liveworkspace/workbench/lib/thumbnail-cache';

// The page's cache of document snapshot thumbnails (docs/specs/006-document/document-snapshots.md), every editor's
// (@liveworkspace/workbench/lib/thumbnail-cache), over this one's read. Keyed by the viewer's appearance too: each half
// of a tab is its own picture.

type ThumbnailRequest = {
  ownerId: string;
  documentId: string;
  version: number;
  shareCode: string | null;
  // The viewer's, so the picture is the tab as they see it (document-snapshots.md "In the viewer's half").
  appearance: Appearance;
};

export const {
  thumbnailKey,
  peekThumbnail,
  loadThumbnail,
  markThumbnailBroken,
  resetThumbnailCache,
} = createThumbnailCache<ThumbnailRequest>({
  keyOf: (req) => [req.ownerId, req.documentId, req.version, req.shareCode, req.appearance],
  fetchUrl: (req) =>
    apiFetchDocumentThumbnailUrl(req.ownerId, req.documentId, {
      version: req.version,
      shareCode: req.shareCode,
      appearance: req.appearance,
    }),
});
