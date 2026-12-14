// What a drag from the page carries (extension.md "Side panel" "Drop onto it"): text, a link or an image, read off the
// drag's data, and the send it becomes, always with the page's title and link.
import type { AppName } from '@liveworkspace/sites';
import type { PlaceKind, SendPayload } from '../shared/places';

export type Dropped = {
  text: string | null;
  link: string | null;
  imageUrl: string | null;
  file: File | null;
};

/** The kind of place an item of each app takes a drop as; livehuddle's spaces take none. */
export const KIND_OF_APP: Partial<Record<AppName, PlaceKind>> = {
  liveplanner: 'card',
  liveknowledge: 'knowledge',
  livedesign: 'design',
  livediagram: 'diagram',
  livedocuments: 'doc',
};

/** What a drop becomes, in the words the drop zone shows. */
export const LANDS_AS: Record<PlaceKind, string> = {
  card: 'a new card',
  knowledge: 'a new section',
  design: 'a picture and a note',
  diagram: 'a picture and a note',
  doc: 'a quote',
};

const ACCEPTED = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];

/** Whether a drag might carry something the panel takes, from its types alone (its data is readable only on drop). */
export const carriesSomething = (types: readonly string[]) =>
  types.some(
    (t) => t === 'Files' || t === 'text/plain' || t === 'text/uri-list' || t === 'text/html',
  );

const firstUri = (list: string) =>
  list
    .split(/\r?\n/)
    .map((l) => l.trim())
    .find((l) => l && !l.startsWith('#')) ?? null;

const isWebUrl = (s: string) => /^https?:\/\//i.test(s);

/** The drag's data, read on drop. An image's address comes from its HTML (`<img src>`, read by pattern: the page's HTML
 *  is never parsed into a document here). */
export function readDrop(data: Pick<DataTransfer, 'getData' | 'files'>): Dropped {
  const file = Array.from(data.files ?? []).find((f) => ACCEPTED.includes(f.type)) ?? null;
  const html = data.getData('text/html') || '';
  const uri = firstUri(data.getData('text/uri-list') || '');
  const plain = (data.getData('text/plain') || '').trim();
  const img = /<img\b[^>]*?\bsrc\s*=\s*["']([^"']+)["']/i.exec(html)?.[1] ?? null;
  // A dragged picture carries its own address as its link and its alt or address as its text.
  const imageUrl = img && isWebUrl(img) ? img.replace(/&amp;/g, '&') : null;
  const link =
    uri && isWebUrl(uri) ? uri : plain && isWebUrl(plain) && !/\s/.test(plain) ? plain : null;
  const text = plain && plain !== link && plain !== imageUrl ? plain : null;
  return { text, link: link === imageUrl ? null : link, imageUrl, file };
}

export const hasContent = (d: Dropped) => Boolean(d.text || d.link || d.imageUrl || d.file);

export type PageInfo = { title: string; url: string } | null;

/** The send a drop makes: the page's title and link (or the dragged link's, with no page), the words as a quote, a
 *  dragged link as a note, and the picture. */
export function payloadOf(
  dropped: Dropped,
  page: PageInfo,
  image: SendPayload['image'] = null,
): SendPayload {
  const url = page?.url || dropped.link || dropped.imageUrl || '';
  const title = page?.title || (dropped.link ? hostOf(dropped.link) : '') || 'A web page';
  const notes: string[] = [];
  if (dropped.link && dropped.link !== url) notes.push(dropped.link);
  // A picture that could not be fetched still lands, as its address.
  if (dropped.imageUrl && !image) notes.push(dropped.imageUrl);
  return { title, url, quote: dropped.text, note: notes.length ? notes.join('\n') : null, image };
}

function hostOf(url: string) {
  try {
    return new URL(url).host;
  } catch {
    return '';
  }
}

/** A picture as a data URL with its size: a dropped file, or an address the panel may fetch. Null when it can't be
 *  read (another site that refuses the panel) or isn't a picture the apps store. */
export async function readImage(
  dropped: Dropped,
  doFetch: typeof fetch = (i, o) => fetch(i, o),
): Promise<SendPayload['image']> {
  let blob: Blob | null = dropped.file;
  if (!blob && dropped.imageUrl) {
    blob = await doFetch(dropped.imageUrl, { credentials: 'omit' })
      .then((r) => (r.ok ? r.blob() : null))
      .catch(() => null);
  }
  if (!blob || !ACCEPTED.includes(blob.type)) return null;
  const size = await sizeOf(blob).catch(() => null);
  if (!size) return null;
  return {
    dataUrl: `data:${blob.type};base64,${base64Of(new Uint8Array(await blob.arrayBuffer()))}`,
    ...size,
  };
}

/** Bytes as base64, a chunk at a time so a large picture never builds one huge argument list. */
export function base64Of(bytes: Uint8Array): string {
  let binary = '';
  for (let at = 0; at < bytes.length; at += 0x8000)
    binary += String.fromCharCode(...bytes.subarray(at, at + 0x8000));
  return btoa(binary);
}

async function sizeOf(blob: Blob): Promise<{ width: number; height: number }> {
  const bitmap = await createImageBitmap(blob);
  const size = { width: bitmap.width, height: bitmap.height };
  bitmap.close();
  return size;
}
