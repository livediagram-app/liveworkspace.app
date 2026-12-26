// Bulk Create's picture columns (docs/specs/007-editor/bulk-create.md "A run" 1): each distinct address downloaded in
// the browser (the image search's download: CORS, no credentials, no referrer, an image/ type, the pipeline's source
// cap) and stored through the import image pipeline, one session a run. Anything else is a picture miss: the made
// page keeps the template's picture and the run lists it. Three at a time, as the pipeline's sessions go.
import type { BulkPicture } from '@livedesign/design';
import { downloadImage } from '@liveworkspace/workbench/lib/image-search/pick';
import type {
  ImportImageSource,
  ImportImageOutcome,
} from '@liveworkspace/workbench/lib/import-images/types';
import { debugLog } from '@liveworkspace/workbench/lib/debug-log';
import { cutText } from '@liveworkspace/model-core/text-cut';

/** The longest address read. */
export const BULK_URL_MAX = 2048;
const CONCURRENCY = 3;

/** Whether a value is an address a picture can be downloaded from: http or https, within BULK_URL_MAX. */
export function isBulkPictureUrl(value: string): boolean {
  const v = value.trim();
  if (v === '' || v.length > BULK_URL_MAX) return false;
  try {
    const url = new URL(v);
    return url.protocol === 'https:' || url.protocol === 'http:';
  } catch {
    return false;
  }
}

export type BulkPictureLoad = {
  // Address to the stored picture, for each that loaded.
  pictures: Map<string, BulkPicture>;
  // The addresses that did not (blank values are neither).
  failed: Set<string>;
};

/**
 * Downloads and stores every distinct address in `values`, telling `onProgress(done, total)` as each settles. Stops
 * starting new ones once `cancelled()` says so. Never throws.
 */
export async function loadBulkPictures(
  values: Iterable<string>,
  store: (source: ImportImageSource) => Promise<ImportImageOutcome>,
  {
    onProgress = () => {},
    cancelled = () => false,
    fetchImpl = fetch,
  }: {
    onProgress?: (done: number, total: number) => void;
    cancelled?: () => boolean;
    fetchImpl?: typeof fetch;
  } = {},
): Promise<BulkPictureLoad> {
  const distinct = [...new Set([...values].map((v) => v.trim()).filter((v) => v !== ''))];
  const pictures = new Map<string, BulkPicture>();
  const failed = new Set<string>();
  const queue = distinct.filter((v) => {
    if (isBulkPictureUrl(v)) return true;
    failed.add(v);
    return false;
  });
  let done = failed.size;
  onProgress(done, distinct.length);
  const one = async (url: string) => {
    try {
      const blob = await downloadImage(url, fetchImpl);
      if (typeof blob === 'string') {
        debugLog('[bulk] picture', { outcome: blob });
        failed.add(url);
        return;
      }
      const name = cutText(url.split('/').pop()?.split('?')[0] ?? '', 80) || 'picture';
      const stored = await store({ kind: 'blob', blob, name });
      if (stored.ok)
        pictures.set(url, {
          imageId: stored.imageId,
          naturalWidth: stored.width,
          naturalHeight: stored.height,
        });
      else failed.add(url);
      debugLog('[bulk] picture', { outcome: stored.ok ? stored.kind : stored.failure });
    } catch {
      failed.add(url);
    } finally {
      done++;
      onProgress(done, distinct.length);
    }
  };
  let next = 0;
  const worker = async () => {
    while (next < queue.length && !cancelled()) await one(queue[next++]!);
  };
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, queue.length) }, worker));
  return { pictures, failed };
}
