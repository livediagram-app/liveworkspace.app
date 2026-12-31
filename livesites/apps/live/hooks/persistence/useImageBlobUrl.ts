'use client';

// An image's authenticated bytes as a blob URL (@liveworkspace/workbench/hooks/persistence/useImageBlobUrl), through
// this editor's api client, which names the item a site.
import {
  createItemImageBlobUrl,
  type ImageBlobState,
} from '@liveworkspace/workbench/hooks/persistence/useImageBlobUrl';
import { apiFetchImageBlobUrl, releaseImageBlobUrl } from '@/lib/api-client';

const useSharedImageBlobUrl = createItemImageBlobUrl({
  apiFetchImageBlobUrl: (ownerId, imageId, { itemId, ...opts }) =>
    apiFetchImageBlobUrl(ownerId, imageId, { siteId: itemId, ...opts }),
  releaseImageBlobUrl,
});

export function useImageBlobUrl(
  ownerId: string,
  imageId: string | null,
  // `maxEdge`: the longest side to show it at (image-display.ts); this device's display size when
  // absent, a gallery tile's for the picker.
  { siteId, ...opts }: { siteId: string; shareCode?: string | null; maxEdge?: number } = {
    siteId: '',
  },
): ImageBlobState {
  return useSharedImageBlobUrl(ownerId, imageId, { itemId: siteId, ...opts });
}
