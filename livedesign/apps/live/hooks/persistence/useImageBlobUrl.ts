'use client';

// An image's authenticated bytes as a blob URL (@liveworkspace/workbench/hooks/persistence/useImageBlobUrl), through
// this editor's api client, which names the item a design.
import {
  createImageBlobUrl,
  type ImageBlobState,
} from '@liveworkspace/workbench/hooks/persistence/useImageBlobUrl';
import { apiFetchImageBlobUrl, releaseImageBlobUrl } from '@/lib/api-client';

const useSharedImageBlobUrl = createImageBlobUrl({
  apiFetchImageBlobUrl: (ownerId, imageId, { documentId, ...opts }) =>
    apiFetchImageBlobUrl(ownerId, imageId, { designId: documentId, ...opts }),
  releaseImageBlobUrl,
});

export function useImageBlobUrl(
  ownerId: string,
  imageId: string | null,
  // `maxEdge`: the longest side to show it at (image-display.ts); this device's display size when
  // absent, a gallery tile's for the picker.
  { designId, ...opts }: { designId: string; shareCode?: string | null; maxEdge?: number } = {
    designId: '',
  },
): ImageBlobState {
  return useSharedImageBlobUrl(ownerId, imageId, { documentId: designId, ...opts });
}
