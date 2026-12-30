// The browser half of the import image pipeline: the shared canvas codec (browser-codec.ts) and the
// session wired to the api and Offline Mode
// (docs/specs/020-import-export/blueprints/import-image-pipeline.md "Interfaces and contracts").
// Proven end to end in the running editor; everything it composes is unit-tested.

import { sha256Hex } from '@liveworkspace/api-schema/sha256';
import type { ImageUploadDeps } from '../upload-image';
import { createImportImageSession } from './session';
import type { ImportImageSession } from './types';
import { createBrowserImageCodec } from './browser-codec';
import type { WasmWebpEncode } from './webp';
import { blobToDataUrl } from '../blob-data-url';

// One session per import: cloud items upload to the owner's gallery,
// Offline Mode items embed (docs/specs/006 offline-mode.md).
// `offline` states it outright where there is no open item to ask (an import from the
// Explorer page); otherwise the item's id decides.
//
// `loadWebpWasm` is libwebp as WASM, fetched only when a canvas cannot encode WebP itself. The editor's own dynamic
// import, so its bundler makes the chunk and the .wasm asset.
export function createImportImageSessions({
  apiUploadImage,
  isOfflineIdSync,
  loadWebpWasm,
}: ImageUploadDeps & { loadWebpWasm: () => Promise<{ default: unknown }> }) {
  const codec = createBrowserImageCodec({
    loadWebpWasm: async () => (await loadWebpWasm()).default as WasmWebpEncode,
  });
  return function createBrowserImportImageSession({
    ownerId,
    itemId,
    offline,
  }: {
    ownerId: string;
    itemId: string | null;
    offline?: boolean;
  }): ImportImageSession {
    return createImportImageSession({
      offline: offline ?? (!!itemId && isOfflineIdSync(itemId)),
      codec,
      toDataUrl: blobToDataUrl,
      upload: async (prepared, name) => {
        const bytes = await prepared.blob.arrayBuffer();
        const { image, deduped } = await apiUploadImage(ownerId, {
          bytes,
          contentType: prepared.mimeType,
          sha256: await sha256Hex(bytes),
          width: prepared.width,
          height: prepared.height,
          originalName: name,
        });
        return { imageId: image.id, deduped };
      },
    });
  };
}
