// The page's uploads, before any of their code is in (one-explorer.md "Uploading"): one queue a page, whichever
// Explorer, panel or folder started it, so it outlives the panel being closed and the person moving on. The queue and
// what draws a file's picture are fetched with the first file.

import type { FileSummary } from '@liveworkspace/files';
import type { Item } from '@liveworkspace/index-client';
import type { FilesHost } from '../host';
import type { UploadPlace, UploadQueue } from './queue';

/** What the page's Explorer hears: a file added, and later its thumbnail. */
export type UploadEvent = { item: Item; file: FileSummary | null };

let queue: UploadQueue | null = null;
let making: Promise<UploadQueue> | null = null;
const queueListeners = new Set<() => void>();
const eventListeners = new Set<(event: UploadEvent) => void>();

const tell = (event: UploadEvent) => {
  for (const listener of eventListeners) listener(event);
};

function queueFor(host: FilesHost): Promise<UploadQueue> {
  making ??= import('./make-queue')
    .then(({ makeQueue }) => {
      queue = makeQueue(host, tell);
      for (const listener of queueListeners) listener();
      return queue;
    })
    .catch((error: unknown) => {
      // Its code didn't land (offline): the next file asks again.
      making = null;
      throw error;
    });
  return making;
}

/** Sends files to a place. `read` is what was chosen, or dropped (a folder's files take a moment to list). */
export async function startUploads(
  host: FilesHost,
  read: readonly File[] | Promise<readonly File[]>,
  place: UploadPlace,
): Promise<void> {
  const [made, files] = await Promise.all([queueFor(host), read]);
  made.add(files, place);
}

/** The queue, once there is one. */
export const uploadQueue = (): UploadQueue | null => queue;
export function onUploadQueue(listener: () => void): () => void {
  queueListeners.add(listener);
  return () => void queueListeners.delete(listener);
}

export function onUploaded(listener: (event: UploadEvent) => void): () => void {
  eventListeners.add(listener);
  return () => void eventListeners.delete(listener);
}

/** For tests: a page with no uploads. */
export function resetUploads(): void {
  queue?.clear();
  queue = null;
  making = null;
  for (const listener of queueListeners) listener();
}
