// The browser half of the import image pipeline: the shared canvas codec (workbench browser-codec.ts) and the
// session wired to the api and Offline Mode
// (docs/specs/020-import-export/blueprints/import-image-pipeline.md "Interfaces and contracts").
// Proven end to end in the running editor; everything it composes is unit-tested.

import { sha256Hex } from '@livedocuments/api-schema';
import { apiUploadImage } from '../api/images';
import { isOfflineIdSync } from '../offline/offline-store';
import { createImportImageSession } from '@liveworkspace/workbench/lib/import-images/session';
import type { ImportImageSession } from '@liveworkspace/workbench/lib/import-images/types';
import { createBrowserImageCodec } from '@liveworkspace/workbench/lib/import-images/browser-codec';
import type { WasmWebpEncode } from '@liveworkspace/workbench/lib/import-images/webp';
import { blobToDataUrl } from '@liveworkspace/workbench/lib/blob-data-url';

// libwebp as WASM, fetched only when a canvas cannot encode WebP itself: its own chunk and .wasm asset.
const browserImageCodec = createBrowserImageCodec({
  loadWebpWasm: async () => (await import('@jsquash/webp/encode')).default as WasmWebpEncode,
});

// One session per import: cloud documents upload to the owner's gallery,
// Offline Mode documents embed (docs/specs/006-document/offline-mode.md).
// `offline` states it outright where there is no open document to ask (an import from the
// Explorer page); otherwise the document's id decides.
export function createBrowserImportImageSession({
  ownerId,
  documentId,
  offline,
}: {
  ownerId: string;
  documentId: string | null;
  offline?: boolean;
}): ImportImageSession {
  return createImportImageSession({
    offline: offline ?? (!!documentId && isOfflineIdSync(documentId)),
    codec: browserImageCodec,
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
}
