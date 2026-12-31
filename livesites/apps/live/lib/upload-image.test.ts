import { expect, it, vi } from 'vitest';
import { ApiError } from '@liveworkspace/workbench/lib/api/api-error';

const { apiUploadImage } = vi.hoisted(() => ({ apiUploadImage: vi.fn() }));
vi.mock('./api-client', () => ({ apiUploadImage }));
vi.mock('./offline/offline-store', () => ({ isOfflineIdSync: () => false }));
vi.stubGlobal(
  'Image',
  class {
    onload: (() => void) | null = null;
    naturalWidth = 640;
    naturalHeight = 480;
    set src(_url: string) {
      queueMicrotask(() => this.onload?.());
    }
  },
);
vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:fake');
vi.spyOn(URL, 'revokeObjectURL').mockReturnValue(undefined);

const { uploadImageFile } = await import('./upload-image');

// What this editor binds (the upload's own tests are in packages/workbench): the refusals it words itself.
it.each([
  ['malformed_jpeg', 'This JPEG could not be read. Save it again, or use a PNG.'],
  ['images_unavailable', 'Image uploads are not available on this server.'],
])('says %s in its own words', async (code, words) => {
  apiUploadImage.mockRejectedValue(new ApiError('upload image', 415, code));
  const file = new File([new Uint8Array([1])], 'pic.jpg', { type: 'image/jpeg' });
  await expect(uploadImageFile('owner-a', file)).rejects.toThrow(words);
});
