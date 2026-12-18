// PNG, WebP and GIF metadata strippers (liveworkspace/docs/specs/006-media/media.md "Uploads", Work Tracker 1950),
// the JPEG one's siblings (jpeg-strip.ts). Each walks its format's chunks left to right with every length checked
// against the bytes there are, keeps only what changes how the picture looks, and drops the rest: PNG's eXIf, tEXt,
// zTXt, iTXt (where XMP lives) and tIME, WebP's EXIF and XMP, GIF's comments and XMP, and every chunk it doesn't
// know. Byte-level, never a decode: every kept chunk is copied as it was, so the pixels are bit-identical.
//
// A file whose structure doesn't hold (a length past the end, a missing first or last chunk) is handed back
// untouched, never half-rewritten: a browser may still show such a file, and a refusal would turn away a picture
// that worked before. It is stored as sent, which may keep its metadata; the spec says so. (The JPEG stripper
// refuses a malformed JPEG instead: its walk was there first, and a JPEG is where a camera's GPS lives.)
//
// Each walk is linear in the file's size, copying kept ranges once at the end, so the upload cap's worth of the
// worst case (a GIF of one-byte sub-blocks, a PNG of empty chunks) stays well inside a Worker's CPU budget.

import { exifOrientation, orientationSegment } from '@liveworkspace/media';

/** A run of the input kept as it is, or bytes written in its place. */
type Part = { from: number; to: number } | Uint8Array;

function assemble(src: Uint8Array, parts: readonly Part[]): ArrayBuffer {
  let length = 0;
  for (const part of parts)
    length += part instanceof Uint8Array ? part.length : part.to - part.from;
  const out = new Uint8Array(length);
  let at = 0;
  for (const part of parts) {
    if (part instanceof Uint8Array) {
      out.set(part, at);
      at += part.length;
    } else {
      out.set(src.subarray(part.from, part.to), at);
      at += part.to - part.from;
    }
  }
  return out.buffer;
}

// Adds a kept range, joining it to the one before when they touch, so a file with nothing to drop is one copy.
function keep(parts: Part[], from: number, to: number): void {
  const last = parts[parts.length - 1];
  if (last && !(last instanceof Uint8Array) && last.to === from) last.to = to;
  else parts.push({ from, to });
}

const fourCC = (src: Uint8Array, at: number) =>
  String.fromCharCode(src[at]!, src[at + 1]!, src[at + 2]!, src[at + 3]!);

const opensWith = (src: Uint8Array, at: number, text: string) =>
  at + text.length <= src.length && [...text].every((c, k) => src[at + k] === c.charCodeAt(0));

const EXIF_ID = [0x45, 0x78, 0x69, 0x66, 0x00, 0x00]; // "Exif\0\0"

// The Exif Orientation in a TIFF block (PNG's eXIf, which has no "Exif\0\0" in front), or null for none or the
// default; read through the JPEG helper, which expects the identifier.
function tiffOrientation(src: Uint8Array, from: number, to: number): number | null {
  const withId = new Uint8Array(EXIF_ID.length + (to - from));
  withId.set(EXIF_ID);
  withId.set(src.subarray(from, to), EXIF_ID.length);
  return exifOrientation(withId, 0, withId.length);
}

// ---------- PNG ----------------------------------------------------------------------------------------------------

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

// Ancillary chunks that change how the picture looks, kept: transparency, colour (gamma, chromaticities, sRGB, an
// ICC profile, significant bits, coding-independent code points and HDR levels), the background, the pixel aspect,
// and APNG's animation (acTL, fcTL, fdAT). Every critical chunk (an upper-case first letter) is kept too.
const PNG_KEPT = new Set([
  'tRNS',
  'gAMA',
  'cHRM',
  'sRGB',
  'iCCP',
  'sBIT',
  'cICP',
  'mDCV',
  'mDCv',
  'cLLI',
  'cLLi',
  'bKGD',
  'pHYs',
  'acTL',
  'fcTL',
  'fdAT',
]);

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (const byte of bytes) c = CRC_TABLE[(c ^ byte) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

const u32be = (src: Uint8Array, at: number) =>
  ((src[at]! << 24) | (src[at + 1]! << 16) | (src[at + 2]! << 8) | src[at + 3]!) >>> 0;

// An eXIf chunk holding the Orientation alone, in the same TIFF the JPEG stripper writes back.
function pngOrientationChunk(orientation: number): Uint8Array {
  const tiff = orientationSegment(orientation).slice(4 + EXIF_ID.length);
  const chunk = new Uint8Array(12 + tiff.length);
  const view = new DataView(chunk.buffer);
  view.setUint32(0, tiff.length);
  chunk.set([0x65, 0x58, 0x49, 0x66], 4); // "eXIf"
  chunk.set(tiff, 8);
  view.setUint32(8 + tiff.length, crc32(chunk.subarray(4, 8 + tiff.length)));
  return chunk;
}

/**
 * A PNG without its metadata: the signature, IHDR first, every critical and rendering chunk as it was, the eXIf's
 * Orientation alone (a browser turns a PNG by it), up to IEND; nothing after IEND. Untouched when malformed.
 */
export function stripPngMetadata(input: ArrayBuffer): ArrayBuffer {
  const src = new Uint8Array(input);
  if (src.length < 8 || PNG_SIGNATURE.some((b, k) => src[k] !== b)) return input;
  const parts: Part[] = [];
  keep(parts, 0, 8);
  let at = 8;
  let first = true;
  let orientation: number | null = null;
  let afterIhdr = -1;
  while (true) {
    if (at + 12 > src.length) return input;
    const length = u32be(src, at);
    // A chunk's length is at most 2^31 - 1, and it must fit in what is left.
    if (length > 0x7fffffff || length > src.length - at - 12) return input;
    const type = fourCC(src, at + 4);
    const end = at + 12 + length;
    if (first && type !== 'IHDR') return input;
    first = false;
    const critical = (src[at + 4]! & 0x20) === 0;
    if (type === 'eXIf') {
      // The first eXIf counts, as a browser reads it.
      orientation ??= tiffOrientation(src, at + 8, at + 8 + length) ?? 0;
    } else if (critical || PNG_KEPT.has(type)) {
      keep(parts, at, end);
      if (type === 'IHDR') afterIhdr = parts.length;
    }
    at = end;
    if (type === 'IEND') break;
  }
  if (orientation) parts.splice(afterIhdr, 0, pngOrientationChunk(orientation));
  return assemble(src, parts);
}

// ---------- WebP ---------------------------------------------------------------------------------------------------

// The chunks an extended WebP draws with: its header, colour profile, animation and frames, alpha and bitstreams.
const WEBP_KEPT = new Set(['VP8X', 'ICCP', 'ANIM', 'ANMF', 'ALPH', 'VP8 ', 'VP8L']);
const VP8X_EXIF = 0x08;
const VP8X_XMP = 0x04;

const u32le = (src: Uint8Array, at: number) =>
  (src[at]! | (src[at + 1]! << 8) | (src[at + 2]! << 16) | (src[at + 3]! << 24)) >>> 0;

/**
 * A WebP without its metadata. A simple WebP (one VP8 or VP8L chunk) can't carry any and is kept to its RIFF size;
 * an extended one (VP8X first) loses its EXIF, XMP and unknown chunks, with the VP8X flags for EXIF and XMP cleared
 * and the RIFF size written again. Nothing past the RIFF size is kept. Untouched when malformed.
 */
export function stripWebpMetadata(input: ArrayBuffer): ArrayBuffer {
  const src = new Uint8Array(input);
  if (src.length < 20 || !opensWith(src, 0, 'RIFF') || !opensWith(src, 8, 'WEBP')) return input;
  const riffEnd = 8 + u32le(src, 4);
  if (riffEnd > src.length || riffEnd < 20) return input;
  const parts: Part[] = [];
  keep(parts, 0, 12);
  let at = 12;
  let first = true;
  let vp8xFlagsAt = -1;
  while (at < riffEnd) {
    if (at + 8 > riffEnd) return input;
    const size = u32le(src, at + 4);
    const padded = size + (size & 1);
    if (padded > riffEnd - at - 8) return input;
    const type = fourCC(src, at);
    const end = at + 8 + padded;
    if (first) {
      // A simple file is its one bitstream chunk: nothing to strip but what lies past the RIFF size.
      if (type === 'VP8 ' || type === 'VP8L') {
        return riffEnd === src.length ? input : input.slice(0, riffEnd);
      }
      if (type !== 'VP8X' || size < 10) return input;
      vp8xFlagsAt = at + 8;
    }
    first = false;
    if (WEBP_KEPT.has(type)) keep(parts, at, end);
    at = end;
  }
  if (vp8xFlagsAt < 0) return input;
  const out = new Uint8Array(assemble(src, parts));
  // The VP8X chunk is the first after the 12-byte header, wherever the rest moved.
  out[20] = src[vp8xFlagsAt]! & ~(VP8X_EXIF | VP8X_XMP);
  new DataView(out.buffer).setUint32(4, out.length - 8, true);
  return out.buffer;
}

// ---------- GIF ----------------------------------------------------------------------------------------------------

// Application extensions that change how the picture plays or looks: the loop count, and an ICC profile.
const GIF_KEPT_APPS = ['NETSCAPE2.0', 'ANIMEXTS1.0', 'ICCRGBG1012'];
const GIF_EXTENSION = 0x21;
const GIF_IMAGE = 0x2c;
const GIF_TRAILER = 0x3b;
const GIF_COMMENT = 0xfe;
const GIF_APPLICATION = 0xff;

// The end of a run of sub-blocks starting at `at` (just past its zero-length terminator), or -1 past the end.
function subBlocksEnd(src: Uint8Array, at: number): number {
  while (at < src.length) {
    const size = src[at]!;
    at += 1 + size;
    if (size === 0) return at;
  }
  return -1;
}

/**
 * A GIF without its metadata: the header, screen and colour tables, every image with its graphic control, and the
 * loop and colour-profile application extensions as they were; comments, XMP and other application extensions
 * gone; nothing after the trailer. Untouched when malformed (a block past the end, or no trailer).
 */
export function stripGifMetadata(input: ArrayBuffer): ArrayBuffer {
  const src = new Uint8Array(input);
  if (src.length < 13 || !(opensWith(src, 0, 'GIF87a') || opensWith(src, 0, 'GIF89a'))) {
    return input;
  }
  const packed = src[10]!;
  let at = 13 + (packed & 0x80 ? 3 * (1 << ((packed & 0x07) + 1)) : 0);
  if (at > src.length) return input;
  const parts: Part[] = [];
  keep(parts, 0, at);
  while (at < src.length) {
    const block = src[at]!;
    if (block === GIF_TRAILER) {
      keep(parts, at, at + 1);
      return assemble(src, parts);
    }
    if (block === GIF_IMAGE) {
      if (at + 10 > src.length) return input;
      const local = src[at + 9]!;
      const data = at + 10 + (local & 0x80 ? 3 * (1 << ((local & 0x07) + 1)) : 0);
      // The LZW minimum code size, then the image's sub-blocks.
      if (data + 1 > src.length) return input;
      const end = subBlocksEnd(src, data + 1);
      if (end < 0) return input;
      keep(parts, at, end);
      at = end;
      continue;
    }
    if (block !== GIF_EXTENSION || at + 2 > src.length) return input;
    const label = src[at + 1]!;
    const end = subBlocksEnd(src, at + 2);
    if (end < 0) return input;
    const application =
      label === GIF_APPLICATION &&
      src[at + 2] === 11 &&
      GIF_KEPT_APPS.some((name) => opensWith(src, at + 3, name));
    // A graphic control and a plain text extension draw; a comment and any other application extension don't.
    if (label !== GIF_COMMENT && (label !== GIF_APPLICATION || application)) keep(parts, at, end);
    at = end;
  }
  return input;
}

/** The picture without its metadata, by its sniffed type: PNG, WebP or GIF; anything else as it is. */
export function stripImageMetadata(type: string, input: ArrayBuffer): ArrayBuffer {
  if (type === 'image/png') return stripPngMetadata(input);
  if (type === 'image/webp') return stripWebpMetadata(input);
  if (type === 'image/gif') return stripGifMetadata(input);
  return input;
}
