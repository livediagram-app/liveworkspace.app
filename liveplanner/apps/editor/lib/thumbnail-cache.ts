import { createThumbnailCache } from '@liveworkspace/workbench/lib/thumbnail-cache';
import { apiFetchProjectThumbnailUrl } from '@/lib/api-client';

export {
  THUMBNAIL_CACHE_MAX,
  type ThumbnailEntry,
} from '@liveworkspace/workbench/lib/thumbnail-cache';

// The page's cache of project snapshot thumbnails (docs/specs/006-project/project-snapshots.md), every editor's
// (@liveworkspace/workbench/lib/thumbnail-cache), over this one's read.

type ThumbnailRequest = {
  ownerId: string;
  projectId: string;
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
  keyOf: (req) => [req.ownerId, req.projectId, req.version, req.shareCode],
  fetchUrl: (req) =>
    apiFetchProjectThumbnailUrl(req.ownerId, req.projectId, {
      version: req.version,
      shareCode: req.shareCode,
    }),
});
