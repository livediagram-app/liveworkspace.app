// `@liveworkspace/file-viewer/describe` (liveworkspace/docs/specs/006-media/file-viewer.md "Describing a file"): what a file
// measures and its thumbnail, made in the browser that uploads it. Nothing here is relied on, so a file it can't read
// has neither: it never throws, and it never waits past its time limit. PDF.js is fetched only for a PDF.

import { SNIFF_BYTES, readFileMeta, sniffFile, type FileMeta } from '@liveworkspace/files';
import { describeImage } from './image';
import { describeMedia } from './media';
import { describePdf } from './pdf';

export type Described = { meta: FileMeta; thumb: Blob | null };

/** The whole of it, whatever the file. */
export const DESCRIBE_MS = 20_000;

const nothing = (): Described => ({ meta: {}, thumb: null });

/** Measures `file` and draws its thumbnail. Answers what it can: `{ meta: {}, thumb: null }` for a file it can't read. */
export async function describeFile(file: File, signal?: AbortSignal): Promise<Described> {
  const stop = new AbortController();
  const end = () => stop.abort();
  signal?.addEventListener('abort', end, { once: true });
  const timer = setTimeout(end, DESCRIBE_MS);
  try {
    if (signal?.aborted) return nothing();
    // Each step gives up with the signal; racing it covers a browser call that never answers at all.
    const stopped = new Promise<Described>((resolve) => {
      stop.signal.addEventListener('abort', () => resolve(nothing()), { once: true });
    });
    const { meta, thumb } = await Promise.race([describe(file, stop.signal), stopped]);
    return { meta: readFileMeta(meta), thumb };
  } catch {
    return nothing();
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', end);
    stop.abort();
  }
}

async function describe(file: File, signal: AbortSignal): Promise<Described> {
  const head = new Uint8Array(await file.slice(0, SNIFF_BYTES).arrayBuffer());
  // What the service will find it is, from the same bytes: never what the browser says.
  switch (sniffFile(head, file.size, file.name).group) {
    case 'image':
      return describeImage(file, signal);
    case 'pdf':
      return describePdf(file, signal);
    case 'video':
      return describeMedia(file, 'video', signal);
    case 'audio':
      return describeMedia(file, 'audio', signal);
    default:
      return nothing();
  }
}
