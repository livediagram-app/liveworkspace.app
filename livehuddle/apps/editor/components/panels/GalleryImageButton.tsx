'use client';

// A gallery image's tile (@liveworkspace/workbench/components/image-search/GalleryImageButton), its bytes read through this editor's
// useImageBlobUrl.
import { createGalleryImageButton } from '@liveworkspace/workbench/components/image-search/GalleryImageButton';
import { useImageBlobUrl } from '@/hooks/persistence/useImageBlobUrl';

export const GalleryImageButton = createGalleryImageButton(function useTileBlobUrl(
  ownerId,
  imageId,
  { itemId, ...opts },
) {
  return useImageBlobUrl(ownerId, imageId, { documentId: itemId, ...opts });
});
