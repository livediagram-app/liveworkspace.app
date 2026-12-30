// The browser half of the import image pipeline (docs/specs/020-import-export/blueprints/import-image-pipeline.md
// "Interfaces and contracts"): the editors' one session (@liveworkspace/workbench/lib/import-images/browser), wired to this editor's api
// and offline store.
import { createImportImageSessions } from '@liveworkspace/workbench/lib/import-images/browser';
import type { WasmWebpEncode } from '@liveworkspace/workbench/lib/import-images/webp';
import { apiUploadImage } from '../api/images';
import { isOfflineIdSync } from '../offline/offline-store';

const createSession = createImportImageSessions({
  apiUploadImage,
  isOfflineIdSync,
  // libwebp as WASM: its own chunk and .wasm asset, fetched only when a canvas cannot encode WebP itself.
  loadWebpWasm: async () => (await import('@jsquash/webp/encode')).default as WasmWebpEncode,
});

/** One session per import; `offline` states it outright where there is no open document to ask. */
export function createBrowserImportImageSession({
  documentId,
  ...rest
}: {
  ownerId: string;
  documentId: string | null;
  offline?: boolean;
}) {
  return createSession({ itemId: documentId, ...rest });
}
