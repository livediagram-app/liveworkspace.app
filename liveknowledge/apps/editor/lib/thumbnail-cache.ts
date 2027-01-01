import { createThumbnailCache } from '@liveworkspace/workbench/lib/thumbnail-cache';
import { apiFetchDocumentThumbnailUrl } from '@/lib/api-client';

export {
  THUMBNAIL_CACHE_MAX,
  type ThumbnailEntry,
} from '@liveworkspace/workbench/lib/thumbnail-cache';

// The page's cache of document snapshot thumbnails (docs/specs/006-document/document-snapshots.md), every editor's
// (@liveworkspace/workbench/lib/thumbnail-cache), over this one's read.

type ThumbnailRequest = {
  ownerId: string;
  documentId: string;
  version: number;
  shareCode: string | null;
};

export const {
  thumbnailKey,
  peekThumbnail,
  loadThumbnail,
  markThumbnailBroken,
  resetThumbnailCache,
} = createThumbnailCache<ThumbnailRequest>({
  keyOf: (req) => [req.ownerId, req.documentId, req.version, req.shareCode],
  fetchUrl: (req) =>
    apiFetchDocumentThumbnailUrl(req.ownerId, req.documentId, {
      version: req.version,
      shareCode: req.shareCode,
    }),
});
