// A JPEG's Exif Orientation, read and rewritten without decoding a pixel (liveworkspace/docs/specs/006-media/media.md
// "Uploads"; liveplanner's item-types.md "Turning a picture"). The media service keeps this one tag when it strips a
// JPEG's metadata (jpeg-strip.ts), and an editor turns a picture by uploading it again with the tag rewritten, so a
// JPEG turned ten times is the same pixels as one never turned. Pure: no DOM, runs in Workers, Node and the browser.

const SOI = 0xd8;
const SOS = 0xda;
const APP1 = 0xe1;

const ascii = (text: string) => Array.from(text, (c) => c.charCodeAt(0));
const EXIF_ID = ascii('Exif\0\0');
const ORIENTATION_TAG = 0x0112;
const SHORT = 3;

function opensWith(src: Uint8Array, start: number, end: number, id: number[]) {
  if (end - start < id.length) return false;
  return id.every((byte, k) => src[start + k] === byte);
}

/**
 * The Orientation (2..8) an Exif APP1 payload's first IFD holds, or null: none, the default 1,
 * or an Exif too broken to read (never an error: the picture is fine without it).
 */
export function exifOrientation(src: Uint8Array, start: number, end: number): number | null {
  if (!opensWith(src, start, end, EXIF_ID)) return null;
  const tiff = start + EXIF_ID.length;
  if (tiff + 8 > end) return null;
  const little = src[tiff] === 0x49 && src[tiff + 1] === 0x49; // "II"
  const big = src[tiff] === 0x4d && src[tiff + 1] === 0x4d; // "MM"
  if (!little && !big) return null;
  const u16 = (at: number) =>
    little ? src[at]! | (src[at + 1]! << 8) : (src[at]! << 8) | src[at + 1]!;
  const u32 = (at: number) =>
    little
      ? (src[at]! | (src[at + 1]! << 8) | (src[at + 2]! << 16) | (src[at + 3]! << 24)) >>> 0
      : ((src[at]! << 24) | (src[at + 1]! << 16) | (src[at + 2]! << 8) | src[at + 3]!) >>> 0;
  if (u16(tiff + 2) !== 42) return null;
  const ifd = tiff + u32(tiff + 4);
  if (ifd + 2 > end) return null;
  const entries = u16(ifd);
  for (let n = 0; n < entries; n++) {
    const entry = ifd + 2 + n * 12;
    if (entry + 12 > end) return null;
    if (u16(entry) !== ORIENTATION_TAG) continue;
    if (u16(entry + 2) !== SHORT || u32(entry + 4) !== 1) return null;
    const value = u16(entry + 8);
    return value >= 2 && value <= 8 ? value : null;
  }
  return null;
}

/** A minimal Exif APP1 segment (marker included) holding the Orientation tag alone. */
export function orientationSegment(orientation: number): number[] {
  const payload = [
    ...EXIF_ID,
    // TIFF header, big-endian: "MM", 42, the first IFD at offset 8.
    0x4d,
    0x4d,
    0x00,
    0x2a,
    0x00,
    0x00,
    0x00,
    0x08,
    // IFD0: one entry, Orientation, SHORT, count 1, the value left-justified in its four bytes.
    0x00,
    0x01,
    0x01,
    0x12,
    0x00,
    SHORT,
    0x00,
    0x00,
    0x00,
    0x01,
    0x00,
    orientation & 0xff,
    0x00,
    0x00,
    // No next IFD.
    0x00,
    0x00,
    0x00,
    0x00,
  ];
  const len = payload.length + 2;
  return [0xff, APP1, (len >> 8) & 0xff, len & 0xff, ...payload];
}

/** How a picture is turned, as people see it: a quarter turn left or right, or mirrored left to right. */
export type PictureTurn = 'left' | 'right' | 'flip';

// EXIF's eight orientations, each read as "mirror left to right (or not), then turn clockwise k quarter turns":
// [mirror][k] is the tag. 1 as it is, 6 a quarter turn clockwise, 3 half, 8 a quarter anticlockwise; 2 mirrored,
// 7 the transverse (mirror, then a quarter clockwise), 4 upside-down mirror, 5 the transpose.
const ORIENTATIONS = [
  [1, 6, 3, 8],
  [2, 7, 4, 5],
] as const;

function partsOf(orientation: number): { mirror: 0 | 1; quarter: number } {
  for (const mirror of [0, 1] as const) {
    const quarter = (ORIENTATIONS[mirror] as readonly number[]).indexOf(orientation);
    if (quarter >= 0) return { mirror, quarter };
  }
  return { mirror: 0, quarter: 0 };
}

/**
 * The orientation a picture shown with `orientation` (1..8; anything else reads as 1) takes after `turn` is applied to
 * it as it is seen. A right turn adds a quarter turn; a left takes one away; a flip mirrors the seen picture, which
 * (mirror · turn k) makes (turn -k · mirror) of it.
 */
export function orientationAfter(orientation: number, turn: PictureTurn): number {
  const { mirror, quarter } = partsOf(orientation);
  if (turn === 'right') return ORIENTATIONS[mirror][(quarter + 1) % 4]!;
  if (turn === 'left') return ORIENTATIONS[mirror][(quarter + 3) % 4]!;
  return ORIENTATIONS[mirror === 0 ? 1 : 0][(4 - quarter) % 4]!;
}

/** Whether `bytes` open as a JPEG (its start-of-image marker). */
export const isJpegBytes = (bytes: Uint8Array): boolean =>
  bytes.length >= 4 && bytes[0] === 0xff && bytes[1] === SOI;

type Segment = { marker: number; start: number; end: number; payload: number };

// Each segment before the first scan: its marker and where it starts (its 0xFF) and ends. Ends at the scan, or at the
// first broken or cut-off segment, answering whether it reached the scan.
function* headerSegments(src: Uint8Array): Generator<Segment, boolean> {
  let i = 2;
  while (i < src.length) {
    if (src[i] !== 0xff) return false;
    const start = i;
    while (i < src.length && src[i] === 0xff) i++;
    if (i >= src.length) return false;
    const marker = src[i]!;
    i++;
    if (marker === SOS) return true;
    // A marker with no length (RSTn, TEM) carries nothing to keep apart.
    if ((marker >= 0xd0 && marker <= 0xd7) || marker === 0x01) {
      yield { marker, start, end: i, payload: i };
      continue;
    }
    if (i + 1 >= src.length) return false;
    const len = (src[i]! << 8) | src[i + 1]!;
    if (len < 2 || i + len > src.length) return false;
    yield { marker, start, end: i + len, payload: i + 2 };
    i += len;
  }
  return false;
}

const isExif = (bytes: Uint8Array, s: Segment) =>
  s.marker === APP1 && opensWith(bytes, s.payload, s.end, EXIF_ID);

/**
 * The orientation (1..8) a JPEG is shown with: its first Exif's, 1 when it has none or isn't a JPEG. Reads no further
 * than that Exif, so the file's opening bytes alone will do.
 */
export function jpegOrientation(bytes: Uint8Array): number {
  if (!isJpegBytes(bytes)) return 1;
  for (const seg of headerSegments(bytes)) {
    if (isExif(bytes, seg)) return exifOrientation(bytes, seg.payload, seg.end) ?? 1;
  }
  return 1;
}

/** The orientation (1..8) a PNG is shown with: its first eXIf chunk's, a TIFF block without the identifier a JPEG's
 *  has. 1 for none. */
export function pngOrientation(b: Uint8Array): number {
  for (let at = 8; at + 12 <= b.length;) {
    const length = ((b[at]! << 24) | (b[at + 1]! << 16) | (b[at + 2]! << 8) | b[at + 3]!) >>> 0;
    const end = at + 8 + length;
    if (end > b.length) return 1;
    if (b[at + 4] === 0x65 && b[at + 5] === 0x58 && b[at + 6] === 0x49 && b[at + 7] === 0x66) {
      const exif = new Uint8Array(EXIF_ID.length + length);
      exif.set(EXIF_ID);
      exif.set(b.subarray(at + 8, end), EXIF_ID.length);
      return exifOrientation(exif, 0, exif.length) ?? 1;
    }
    at = end + 4;
  }
  return 1;
}

/** The orientation (1..8) a JPEG or a PNG is shown with, 1 for anything else; its opening bytes alone will do. */
export function pictureOrientation(bytes: Uint8Array): number {
  if (isJpegBytes(bytes)) return jpegOrientation(bytes);
  return bytes[0] === 0x89 && bytes[1] === 0x50 ? pngOrientation(bytes) : 1;
}

/**
 * `bytes` shown with `orientation` instead: every Exif segment before the first scan dropped, one holding only the
 * Orientation written straight after the start of image (none for 1), and every other byte copied as it was, so the
 * picture's pixels are untouched. Null when `bytes` are not a JPEG whose header can be walked.
 */
export function withJpegOrientation(
  bytes: Uint8Array,
  orientation: number,
): Uint8Array<ArrayBuffer> | null {
  if (!isJpegBytes(bytes)) return null;
  const dropped: Segment[] = [];
  const segments = headerSegments(bytes);
  let next = segments.next();
  for (; !next.done; next = segments.next())
    if (isExif(bytes, next.value)) dropped.push(next.value);
  // Never reached a scan: not a header that can be walked.
  if (!next.value) return null;
  const segment = orientation >= 2 && orientation <= 8 ? orientationSegment(orientation) : [];
  const size =
    bytes.length + segment.length - dropped.reduce((sum, s) => sum + (s.end - s.start), 0);
  const out = new Uint8Array(size);
  out.set(bytes.subarray(0, 2), 0);
  out.set(segment, 2);
  let at = 2 + segment.length;
  let from = 2;
  for (const s of dropped) {
    out.set(bytes.subarray(from, s.start), at);
    at += s.start - from;
    from = s.end;
  }
  out.set(bytes.subarray(from), at);
  return out;
}
