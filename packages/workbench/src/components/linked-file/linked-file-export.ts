// The files a tab shows, for an export (liveworkspace/docs/specs/004-index/linked-files.md "Exports and everywhere else"):
// each one the person exporting can read, as a data URL under the key the drawing asks for. A photo from its own bytes,
// drawn no larger than an export needs; any other file's thumbnail. One that can't be read is left out, and the drawing
// stands a quiet box in its place. Never throws, and never waits long.
import {
  isLinkedPicture,
  linkedFileHrefKey,
  linkedFilesIn,
  type LinkedFile,
} from '@liveworkspace/element-model/linked-file';
import { filesClient } from '../../lib/files-client';
import { linkedFileReads } from './linked-file-reads';
import { fetchLinkedThumb } from './linked-file-pictures';

/** The longest an export waits for its files. */
export const LINKED_EXPORT_WAIT_MS = 10_000;
/** The most pixels a photo's longer side is drawn with in an export. */
export const LINKED_EXPORT_EDGE = 2_400;

export type LinkedFileExport = { key: string; href: string; image: HTMLImageElement };

function decoded(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

// Any picture the browser can draw, as one every export format holds. A PNG keeps what it lets through.
async function drawn(blob: Blob): Promise<{ href: string; image: HTMLImageElement } | null> {
  const src = URL.createObjectURL(blob);
  try {
    const img = await decoded(src);
    if (!img?.naturalWidth || !img.naturalHeight) return null;
    const scale = Math.min(1, LINKED_EXPORT_EDGE / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const href =
      blob.type === 'image/jpeg'
        ? canvas.toDataURL('image/jpeg', 0.9)
        : canvas.toDataURL('image/png');
    const image = await decoded(href);
    return image && { href, image };
  } finally {
    URL.revokeObjectURL(src);
  }
}

async function bytesOf(file: LinkedFile): Promise<Blob | null> {
  const held = linkedFileReads.get(file.id);
  const read = held.status === 'here' ? held : await linkedFileReads.read(file.id);
  if (read.status !== 'here') return null;
  if (!isLinkedPicture(read.file))
    return read.file.thumb === undefined ? null : fetchLinkedThumb(file.id, read.file.thumb);
  const { url } = await filesClient.address(file.id);
  const res = await fetch(url);
  return res.ok ? res.blob() : null;
}

export async function linkedFileExports(
  elements: readonly object[],
  waitMs = LINKED_EXPORT_WAIT_MS,
): Promise<LinkedFileExport[]> {
  const done: LinkedFileExport[] = [];
  const all = linkedFilesIn(elements).map(async (file) => {
    try {
      const bytes = await bytesOf(file);
      const picture = bytes && (await drawn(bytes));
      if (picture) done.push({ key: linkedFileHrefKey(file.id), ...picture });
    } catch {
      // Out of reach: its quiet box.
    }
  });
  let timer: ReturnType<typeof setTimeout> | undefined;
  await Promise.race([
    Promise.all(all),
    new Promise((resolve) => (timer = setTimeout(resolve, waitMs))),
  ]);
  clearTimeout(timer);
  return [...done];
}
