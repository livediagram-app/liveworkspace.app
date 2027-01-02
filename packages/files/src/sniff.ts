// What a file really is, from its first bytes (liveworkspace/docs/specs/006-media/files.md "Types"). Nothing the browser
// says is believed: an HTML page called `photo.png` is no image here. What comes out decides how the file is served, so
// the list is short and closed: a few raster pictures, and the sound and film a browser plays. Everything else is
// `application/octet-stream`, saved and never shown by the browser itself. SVG, HTML and XML are text here at most.

import { isTextName, type FileGroup } from './kinds';

/** How many of a file's first bytes the service reads to settle what it is. */
export const SNIFF_BYTES = 4_096;

export const DOWNLOAD_TYPE = 'application/octet-stream';

/** The only types a browser is ever given to show in place. */
export const INLINE_TYPES = [
  'image/png',
  'image/jpeg',
  'image/gif',
  'image/webp',
  'image/avif',
  'video/mp4',
  'video/quicktime',
  'video/webm',
  'audio/mpeg',
  'audio/mp4',
  'audio/aac',
  'audio/wav',
  'audio/ogg',
  'audio/flac',
] as const;
export type InlineType = (typeof INLINE_TYPES)[number];
export const isInlineType = (value: unknown): value is InlineType =>
  typeof value === 'string' && (INLINE_TYPES as readonly string[]).includes(value);

export type Sniffed = { contentType: string; group: FileGroup };

const ascii = (b: Uint8Array, at: number, text: string): boolean => {
  if (b.length < at + text.length) return false;
  for (let i = 0; i < text.length; i++) if (b[at + i] !== text.charCodeAt(i)) return false;
  return true;
};
const bytes = (b: Uint8Array, at: number, want: readonly number[]): boolean =>
  b.length >= at + want.length && want.every((w, i) => b[at + i] === w);

const inline = (contentType: InlineType): Sniffed => ({
  contentType,
  group: contentType.slice(0, contentType.indexOf('/')) as FileGroup,
});

// An ISO base media file (MP4, MOV, M4A, AVIF, HEIC) says which it is in its first box.
function isoMedia(b: Uint8Array): Sniffed | null {
  if (!ascii(b, 4, 'ftyp')) return null;
  const brand = String.fromCharCode(...b.subarray(8, 12));
  if (brand === 'avif' || brand === 'avis') return inline('image/avif');
  // A phone's own picture: most browsers can't show one.
  if (/^(heic|heix|hevc|hevx|heim|heis|mif1|msf1)$/.test(brand))
    return { contentType: DOWNLOAD_TYPE, group: 'other' };
  if (brand === 'qt  ') return inline('video/quicktime');
  if (brand === 'M4A ' || brand === 'M4B ') return inline('audio/mp4');
  return inline('video/mp4');
}

function known(b: Uint8Array): Sniffed | null {
  if (bytes(b, 0, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return inline('image/png');
  if (bytes(b, 0, [0xff, 0xd8, 0xff])) return inline('image/jpeg');
  if (ascii(b, 0, 'GIF87a') || ascii(b, 0, 'GIF89a')) return inline('image/gif');
  if (ascii(b, 0, 'RIFF') && ascii(b, 8, 'WEBP')) return inline('image/webp');
  if (ascii(b, 0, 'RIFF') && ascii(b, 8, 'WAVE')) return inline('audio/wav');
  if (ascii(b, 0, '%PDF-')) return { contentType: 'application/pdf', group: 'pdf' };
  if (bytes(b, 0, [0x1a, 0x45, 0xdf, 0xa3]))
    // WebM's own word, in its header; any other Matroska file is one no browser plays.
    return find(b.subarray(0, 64), 'webm')
      ? inline('video/webm')
      : { contentType: DOWNLOAD_TYPE, group: 'other' };
  if (ascii(b, 0, 'ID3')) return inline('audio/mpeg');
  if (ascii(b, 0, 'OggS')) return inline('audio/ogg');
  if (ascii(b, 0, 'fLaC')) return inline('audio/flac');
  if (b.length > 2 && b[0] === 0xff) {
    // An MPEG frame: layer 0 is an AAC stream, layer 3 an MP3.
    if ((b[1]! & 0xf6) === 0xf0) return inline('audio/aac');
    if ((b[1]! & 0xe6) === 0xe2) return inline('audio/mpeg');
  }
  return isoMedia(b);
}

function find(b: Uint8Array, text: string): boolean {
  for (let i = 0; i + text.length <= b.length; i++) if (ascii(b, i, text)) return true;
  return false;
}

/** Whether bytes read as text: UTF-8, or UTF-16 that says so, with no control no text has. */
export function looksLikeText(head: Uint8Array, whole: boolean): boolean {
  if (bytes(head, 0, [0xff, 0xfe]) || bytes(head, 0, [0xfe, 0xff])) return true;
  for (const c of head)
    if (c < 0x20 && c !== 9 && c !== 10 && c !== 12 && c !== 13 && c !== 27) return false;
  try {
    // A cut head may end inside a character: `stream` lets it.
    new TextDecoder('utf-8', { fatal: true }).decode(head, { stream: !whole });
    return true;
  } catch {
    return false;
  }
}

/** What a file is, from its first SNIFF_BYTES bytes, its size and its name. The name only ever lets text be read as
 *  text: an unknown name over bytes that read as text is text too, when it has no extension of another kind. */
export function sniffFile(head: Uint8Array, size: number, name: string): Sniffed {
  const found = size > 0 ? known(head) : null;
  if (found) return found;
  if (isTextName(name) && (size === 0 || looksLikeText(head, head.length >= size)))
    return { contentType: DOWNLOAD_TYPE, group: 'text' };
  return { contentType: DOWNLOAD_TYPE, group: 'other' };
}
