import { createThumbnailCache } from '@liveworkspace/workbench/lib/thumbnail-cache';
import { apiFetchDesignThumbnailUrl } from '@/lib/api-client';

export {
  THUMBNAIL_CACHE_MAX,
  type ThumbnailEntry,
} from '@liveworkspace/workbench/lib/thumbnail-cache';

// The page's cache of design snapshot thumbnails (docs/specs/006-design/design-snapshots.md), every editor's
// (@liveworkspace/workbench/lib/thumbnail-cache), over this one's read.

type ThumbnailRequest = {
  ownerId: string;
  itemId: string;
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
  keyOf: (req) => [req.ownerId, req.itemId, req.version, req.shareCode],
  fetchUrl: (req) =>
    apiFetchDesignThumbnailUrl(req.ownerId, req.itemId, {
      version: req.version,
      shareCode: req.shareCode,
    }),
});
