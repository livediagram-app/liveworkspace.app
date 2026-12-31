// Every image a person hands the editor (docs/specs/009-elements/images.md): the editors' one upload
// (@liveworkspace/workbench/lib/upload-image: validation, hashing, the dimension read, the offline embed), over this editor's gallery
// upload and offline store.
import { createImageUpload } from '@liveworkspace/workbench/lib/upload-image';
import { apiUploadImage } from './api-client';
import { isOfflineIdSync } from './offline/offline-store';

export type { PickedImage } from '@liveworkspace/workbench/lib/image-search/pick';
export { ImageUploadError, UPLOAD_ACCEPT_ATTR } from '@liveworkspace/workbench/lib/upload-image';

export const { uploadImageFile, addImageFileForItem: addImageFileForSite } = createImageUpload({
  apiUploadImage: (ownerId, file) => apiUploadImage(ownerId, file),
  isOfflineIdSync: (id) => isOfflineIdSync(id),
  messages: {
    images_unavailable: 'Image uploads are not available on this server.',
    malformed_jpeg: 'This JPEG could not be read. Save it again, or use a PNG.',
  },
});
