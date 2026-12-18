import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { orientationSegment } from '@liveworkspace/media';
import {
  stripGifMetadata,
  stripImageMetadata,
  stripPngMetadata,
  stripWebpMetadata,
} from './image-strip';

// PNG, WebP and GIF lose their metadata before they are stored (image-strip.ts; media.md "Uploads", Work Tracker 1950).
// The fixtures carry a camera's GPS: gps.png and gps.webp were written by sharp with an Exif (Make GPSCAM, Model
// SECRETMODEL and a GPS IFD) and an XMP packet holding GPSLatitude; gps.gif is a sharp GIF given a loop, an XMP
// application extension holding GPSLatitude, a comment holding a place and three bytes past its trailer. Each stripped
// fixture was decoded by sharp to the same pixels as the original when this was written.

const fixture = (name: string) => {
  const file = readFileSync(new URL(`./fixtures/${name}`, import.meta.url).pathname);
  return new Uint8Array(file).buffer;
};
const latin1 = (bytes: ArrayBuffer | Uint8Array) =>
  new TextDecoder('latin1').decode(bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes));
const ascii = (text: string) => Array.from(text, (c) => c.charCodeAt(0));
const SECRETS = ['GPSCAM', 'SECRETMODEL', 'GPSLatitude', 'GPSLongitude', '51.5074', 'xmpmeta'];

// CPU time, not wall time, so a busy machine never fails a speed test.
function cpuMs(work: () => void): number {
  const before = process.cpuUsage();
  work();
  const used = process.cpuUsage(before);
  return (used.user + used.system) / 1000;
}

// ---------- PNG ----------------------------------------------------------------------------------------------------

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

function pngChunks(bytes: Uint8Array): { type: string; length: number }[] {
  const out: { type: string; length: number }[] = [];
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  for (let at = 8; at < bytes.length;) {
    const length = view.getUint32(at);
    out.push({ type: latin1(bytes.subarray(at + 4, at + 8)), length });
    at += 12 + length;
  }
  return out;
}

// A chunk with a made-up CRC: the stripper never reads it, and copies kept chunks as they are.
function chunk(type: string, data: number[]): number[] {
  const n = data.length;
  return [
    (n >>> 24) & 0xff,
    (n >>> 16) & 0xff,
    (n >>> 8) & 0xff,
    n & 0xff,
    ...ascii(type),
    ...data,
    1,
    2,
    3,
    4,
  ];
}
const IHDR = chunk('IHDR', [0, 0, 0, 1, 0, 0, 0, 1, 8, 6, 0, 0, 0]);
const IDAT = chunk('IDAT', [9, 9, 9]);
const IEND = chunk('IEND', []);
const png = (...chunks: number[][]) => new Uint8Array([...PNG_SIGNATURE, ...chunks.flat()]).buffer;

describe('stripPngMetadata', () => {
  it('drops the GPS fixture’s eXIf, its XMP and its text, keeping every chunk that draws, byte for byte', () => {
    const input = fixture('gps.png');
    const out = new Uint8Array(stripPngMetadata(input));
    expect(pngChunks(new Uint8Array(input)).map((c) => c.type)).toEqual([
      'IHDR',
      'eXIf',
      'pHYs',
      'zTXt',
      'IDAT',
      'IEND',
    ]);
    expect(pngChunks(out).map((c) => c.type)).toEqual(['IHDR', 'pHYs', 'IDAT', 'IEND']);
    for (const secret of SECRETS) expect(latin1(out)).not.toContain(secret);
    // What is left is the original's own bytes, in order.
    const original = latin1(input);
    const idat = original.indexOf('IDAT') - 4;
    expect(latin1(out)).toContain(original.slice(idat));
  });

  it('keeps colour, transparency and APNG chunks, drops text, time and unknown ancillary ones', () => {
    const kept = [
      chunk('iCCP', [1]),
      chunk('sRGB', [0]),
      chunk('gAMA', [0, 0, 0, 1]),
      chunk('cHRM', [2]),
      chunk('PLTE', [1, 2, 3]),
      chunk('tRNS', [0]),
      chunk('acTL', [0, 0, 0, 1, 0, 0, 0, 0]),
      chunk('fcTL', [5]),
    ];
    const dropped = [
      chunk('tEXt', ascii('Comment\0at 51.5074 N')),
      chunk('iTXt', ascii('XML:com.adobe.xmp\0\0\0\0\0GPSLatitude')),
      chunk('tIME', [7, 234, 12, 18, 0, 0, 0]),
      chunk('prVt', ascii('GPSCAM')),
    ];
    const input = png(
      IHDR,
      ...dropped.slice(0, 2),
      ...kept,
      ...dropped.slice(2),
      IDAT,
      chunk('fdAT', [6]),
      IEND,
    );
    const out = new Uint8Array(stripPngMetadata(input));
    expect(Array.from(out)).toEqual([
      ...PNG_SIGNATURE,
      ...IHDR,
      ...kept.flat(),
      ...IDAT,
      ...chunk('fdAT', [6]),
      ...IEND,
    ]);
  });

  it('writes the eXIf’s Orientation back alone, after IHDR, with a right CRC', () => {
    // The fixture's TIFF with Orientation 6, as the JPEG stripper writes it, plus a GPS marker after it.
    const tiff = orientationSegment(6).slice(10);
    const input = png(IHDR, chunk('eXIf', [...tiff, ...ascii('GPSCAM')]), IDAT, IEND);
    const out = new Uint8Array(stripPngMetadata(input));
    expect(pngChunks(out).map((c) => c.type)).toEqual(['IHDR', 'eXIf', 'IDAT', 'IEND']);
    expect(latin1(out)).not.toContain('GPSCAM');
    const at = 8 + IHDR.length;
    const view = new DataView(out.buffer);
    expect(view.getUint32(at)).toBe(tiff.length);
    expect(Array.from(out.subarray(at + 8, at + 8 + tiff.length))).toEqual(tiff);
    // The CRC-32 of type and data ("eXIf" and the TIFF), as a decoder checks it.
    expect(view.getUint32(at + 8 + tiff.length)).toBe(
      crc32(out.subarray(at + 4, at + 8 + tiff.length)),
    );
    // The default orientation, or an eXIf with none, writes nothing back.
    for (const exif of [orientationSegment(1).slice(10), ascii('MM\0*junk')]) {
      const plain = new Uint8Array(stripPngMetadata(png(IHDR, chunk('eXIf', exif), IDAT, IEND)));
      expect(pngChunks(plain).map((c) => c.type)).toEqual(['IHDR', 'IDAT', 'IEND']);
    }
  });

  it('drops what follows IEND', () => {
    const out = stripPngMetadata(png(IHDR, IDAT, IEND, ascii('GPSCAM trailing')));
    expect(Array.from(new Uint8Array(out))).toEqual([...PNG_SIGNATURE, ...IHDR, ...IDAT, ...IEND]);
  });

  it('hands back a malformed PNG untouched: a chunk past the end, no IHDR first, no IEND, a cut header', () => {
    const overrun = new Uint8Array(png(IHDR, chunk('tEXt', ascii('GPSCAM')), IDAT, IEND));
    overrun[8 + IHDR.length + 3] = 200; // the tEXt's length, now past the end
    const huge = new Uint8Array(png(IHDR, IDAT, IEND));
    huge.set([0xff, 0xff, 0xff, 0xff], 8 + IHDR.length);
    for (const input of [
      overrun.buffer,
      huge.buffer,
      png(chunk('tEXt', ascii('GPSCAM')), IHDR, IDAT, IEND),
      png(IHDR, chunk('tEXt', ascii('GPSCAM')), IDAT),
      png(IHDR, IDAT, [0, 0, 0]),
      new Uint8Array([1, 2, 3]).buffer,
      new Uint8Array([...PNG_SIGNATURE.slice(0, 7), 0]).buffer,
    ]) {
      expect(stripPngMetadata(input)).toBe(input);
    }
  });

  it('walks the upload cap’s worth of empty chunks, and of one huge chunk, quickly', () => {
    // 10 MB of empty tEXt chunks: the most chunks a file can hold, every one walked and dropped.
    const empties = new Uint8Array(10 * 1024 * 1024);
    let at = 0;
    empties.set(PNG_SIGNATURE, at);
    at += 8;
    empties.set(IHDR, at);
    at += IHDR.length;
    const empty = chunk('tEXt', []);
    while (at + empty.length + IEND.length <= empties.length) {
      empties.set(empty, at);
      at += empty.length;
    }
    empties.set(IEND, at);
    const input = empties.slice(0, at + IEND.length).buffer;
    let out = new ArrayBuffer(0);
    expect(cpuMs(() => (out = stripPngMetadata(input)))).toBeLessThan(1000);
    expect(out.byteLength).toBe(8 + IHDR.length + IEND.length);
    const big = png(
      IHDR,
      chunk(
        'IDAT',
        Array.from({ length: 1 }, () => 0),
      ),
      IEND,
    );
    expect(stripPngMetadata(big).byteLength).toBe(big.byteLength);
    const idat = new Uint8Array(10 * 1024 * 1024);
    const one = new Uint8Array([...PNG_SIGNATURE, ...IHDR, ...chunk('IDAT', []), ...IEND]);
    const huge = new Uint8Array(one.length + idat.length);
    huge.set(one.subarray(0, 8 + IHDR.length));
    const view = new DataView(huge.buffer);
    view.setUint32(8 + IHDR.length, idat.length);
    huge.set(ascii('IDAT'), 8 + IHDR.length + 4);
    huge.set(IEND, huge.length - IEND.length);
    expect(cpuMs(() => (out = stripPngMetadata(huge.buffer)))).toBeLessThan(1000);
    expect(out.byteLength).toBe(huge.length);
  });
});

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (const byte of bytes) {
    c ^= byte;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  return (c ^ 0xffffffff) >>> 0;
}

// ---------- WebP ---------------------------------------------------------------------------------------------------

function webpChunks(bytes: Uint8Array): string[] {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const out: string[] = [];
  for (let at = 12; at < bytes.length;) {
    const size = view.getUint32(at + 4, true);
    out.push(latin1(bytes.subarray(at, at + 4)));
    at += 8 + size + (size & 1);
  }
  return out;
}

function riffChunk(type: string, data: number[]): number[] {
  const n = data.length;
  return [
    ...ascii(type),
    n & 0xff,
    (n >>> 8) & 0xff,
    (n >>> 16) & 0xff,
    n >>> 24,
    ...data,
    ...(n & 1 ? [0] : []),
  ];
}
function webp(...chunks: number[][]): ArrayBuffer {
  const body = chunks.flat();
  const n = body.length + 4;
  return new Uint8Array([
    ...ascii('RIFF'),
    n & 0xff,
    (n >>> 8) & 0xff,
    (n >>> 16) & 0xff,
    n >>> 24,
    ...ascii('WEBP'),
    ...body,
  ]).buffer;
}
// VP8X with ICC, alpha, EXIF and XMP flagged, a 1x1 canvas.
const VP8X = riffChunk('VP8X', [0x20 | 0x10 | 0x08 | 0x04, 0, 0, 0, 0, 0, 0, 0, 0, 0]);

describe('stripWebpMetadata', () => {
  it('drops the GPS fixture’s EXIF and XMP, clears their flags and writes the RIFF size again', () => {
    const input = fixture('gps.webp');
    const out = new Uint8Array(stripWebpMetadata(input));
    expect(webpChunks(new Uint8Array(input))).toEqual(['VP8X', 'VP8L', 'EXIF', 'XMP ']);
    expect(webpChunks(out)).toEqual(['VP8X', 'VP8L']);
    for (const secret of SECRETS) expect(latin1(out)).not.toContain(secret);
    const view = new DataView(out.buffer);
    expect(view.getUint32(4, true)).toBe(out.length - 8);
    // Alpha stays flagged; EXIF and XMP don't.
    expect(new Uint8Array(input)[20]).toBe(0x1c);
    expect(out[20]).toBe(0x10);
    // The bitstream comes through whole.
    const original = latin1(input);
    const vp8l = original.indexOf('VP8L');
    const size = new DataView(input).getUint32(vp8l + 4, true);
    expect(latin1(out)).toContain(original.slice(vp8l, vp8l + 8 + size));
  });

  it('keeps the colour profile, animation and alpha, drops unknown chunks, keeps odd sizes padded', () => {
    const kept = [
      riffChunk('ICCP', [1, 2, 3]),
      riffChunk('ANIM', [0, 0, 0, 0, 0, 0]),
      riffChunk('ANMF', [
        ...Array(16).fill(0),
        ...riffChunk('ALPH', [1]),
        ...riffChunk('VP8 ', [2, 3]),
      ]),
    ];
    const input = webp(
      VP8X,
      riffChunk('EXIF', ascii('GPSCAM')),
      ...kept,
      riffChunk('XMP ', ascii('GPSLatitude')),
      riffChunk('ZZZZ', [1]),
    );
    const out = new Uint8Array(stripWebpMetadata(input));
    const expected = new Uint8Array(webp([...VP8X.slice(0, 8), 0x30, ...VP8X.slice(9)], ...kept));
    expect(Array.from(out)).toEqual(Array.from(expected));
  });

  it('keeps a simple WebP as it is, but for what follows its RIFF size', () => {
    const simple = webp(riffChunk('VP8L', [1, 2, 3, 4, 5]));
    expect(stripWebpMetadata(simple)).toBe(simple);
    const trailing = new Uint8Array([...new Uint8Array(simple), ...ascii('GPSCAM')]).buffer;
    expect(Array.from(new Uint8Array(stripWebpMetadata(trailing)))).toEqual(
      Array.from(new Uint8Array(simple)),
    );
    const extended = new Uint8Array([
      ...new Uint8Array(webp(VP8X, riffChunk('VP8L', [1]))),
      ...ascii('GPSCAM'),
    ]).buffer;
    expect(latin1(stripWebpMetadata(extended))).not.toContain('GPSCAM');
  });

  it('hands back a malformed WebP untouched: sizes past the end, a cut chunk, no VP8X first, a short VP8X', () => {
    const longRiff = new Uint8Array(webp(VP8X, riffChunk('EXIF', ascii('GPSCAM'))));
    longRiff[4] = 250;
    const longChunk = new Uint8Array(webp(VP8X, riffChunk('EXIF', ascii('GPSCAM'))));
    longChunk[12 + VP8X.length + 4] = 200;
    const shortRiff = new Uint8Array(webp(VP8X));
    shortRiff[4] = 8;
    for (const input of [
      longRiff.buffer,
      longChunk.buffer,
      shortRiff.buffer,
      webp(VP8X, [...ascii('EXI')]),
      webp(riffChunk('EXIF', ascii('GPSCAM')), VP8X),
      webp(riffChunk('VP8X', [0x08, 0, 0]), riffChunk('EXIF', ascii('GPSCAM'))),
      new Uint8Array([...ascii('RIFF'), 4, 0, 0, 0, ...ascii('WEBQ'), 0, 0, 0, 0, 0, 0, 0, 0])
        .buffer,
      new Uint8Array(ascii('RIFF')).buffer,
    ]) {
      expect(stripWebpMetadata(input)).toBe(input);
    }
  });

  it('walks the upload cap’s worth of empty chunks quickly', () => {
    const empty = riffChunk('ZZZZ', []);
    const count = Math.floor((10 * 1024 * 1024) / empty.length);
    const body = new Uint8Array(12 + VP8X.length + count * empty.length);
    body.set(ascii('RIFF'));
    new DataView(body.buffer).setUint32(4, body.length - 8, true);
    body.set(ascii('WEBP'), 8);
    body.set(VP8X, 12);
    for (let k = 0, at = 12 + VP8X.length; k < count; k++, at += empty.length) body.set(empty, at);
    let out = new ArrayBuffer(0);
    expect(cpuMs(() => (out = stripWebpMetadata(body.buffer)))).toBeLessThan(1000);
    expect(out.byteLength).toBe(12 + VP8X.length);
  });
});

// ---------- GIF ----------------------------------------------------------------------------------------------------

// A 1x1 GIF89a with a two-colour global table, then whatever blocks, then one image and the trailer.
const GIF_HEAD = [...ascii('GIF89a'), 1, 0, 1, 0, 0x80, 0, 0, 0, 0, 0, 255, 255, 255];
const GCE = [0x21, 0xf9, 4, 0, 0, 0, 0, 0];
const IMAGE = [0x2c, 0, 0, 0, 0, 1, 0, 1, 0, 0, 2, 2, 0x4c, 0x01, 0];
const LOOP = [0x21, 0xff, 11, ...ascii('NETSCAPE2.0'), 3, 1, 0, 0, 0];
const subBlocks = (bytes: number[]) => [bytes.length, ...bytes, 0];
const gif = (...blocks: number[][]) => new Uint8Array([...GIF_HEAD, ...blocks.flat(), 0x3b]).buffer;

describe('stripGifMetadata', () => {
  it('drops the GPS fixture’s XMP, its comment and what follows the trailer, keeping its loop and frames', () => {
    const input = fixture('gps.gif');
    const out = new Uint8Array(stripGifMetadata(input));
    expect(latin1(input)).toContain('GPSLatitude');
    expect(latin1(input)).toContain('51.5074');
    for (const secret of SECRETS) expect(latin1(out)).not.toContain(secret);
    expect(latin1(out)).toContain('NETSCAPE2.0');
    expect(out[out.length - 1]).toBe(0x3b);
    // Every byte left is the original's: its head and loop, then its graphic control and image, in order.
    const original = latin1(input);
    const image = original.indexOf('\x21\xf9');
    expect(latin1(out)).toBe(
      original.slice(0, original.indexOf('XMP DataXMP') - 3) +
        original.slice(image, original.lastIndexOf('\x3b', original.length - 3) + 1),
    );
  });

  it('keeps graphic control, plain text, loop and ICC extensions; drops comments and other applications', () => {
    const icc = [0x21, 0xff, 11, ...ascii('ICCRGBG1012'), ...subBlocks([1, 2, 3])];
    const plainText = [0x21, 0x01, 12, ...Array(12).fill(0), ...subBlocks(ascii('Hi'))];
    const comment = [0x21, 0xfe, ...subBlocks(ascii('at 51.5074 N'))];
    const other = [0x21, 0xff, 11, ...ascii('XMP DataXMP'), ...subBlocks(ascii('GPSLatitude'))];
    const local = [0x2c, 0, 0, 0, 0, 1, 0, 1, 0, 0x80, 1, 2, 3, 4, 5, 6, 2, 2, 0x4c, 0x01, 0];
    const input = gif(LOOP, comment, icc, other, GCE, IMAGE, plainText, GCE, local);
    expect(Array.from(new Uint8Array(stripGifMetadata(input)))).toEqual(
      Array.from(new Uint8Array(gif(LOOP, icc, GCE, IMAGE, plainText, GCE, local))),
    );
    // GIF87a and a file with no global table walk too.
    const noTable = new Uint8Array([
      ...ascii('GIF87a'),
      1,
      0,
      1,
      0,
      0,
      0,
      0,
      ...comment,
      ...IMAGE,
      0x3b,
    ]);
    expect(Array.from(new Uint8Array(stripGifMetadata(noTable.buffer)))).toEqual([
      ...ascii('GIF87a'),
      1,
      0,
      1,
      0,
      0,
      0,
      0,
      ...IMAGE,
      0x3b,
    ]);
  });

  it('hands back a malformed GIF untouched: no trailer, a block past the end, an unknown block, a cut table', () => {
    const comment = [0x21, 0xfe, ...subBlocks(ascii('GPSCAM'))];
    const noTrailer = new Uint8Array([...GIF_HEAD, ...comment, ...IMAGE]).buffer;
    const pastEnd = new Uint8Array([...GIF_HEAD, 0x21, 0xfe, 40, ...ascii('GPSCAM')]).buffer;
    const cutImage = new Uint8Array([...GIF_HEAD, ...comment, 0x2c, 0, 0, 0]).buffer;
    const cutData = new Uint8Array([...GIF_HEAD, ...comment, ...IMAGE.slice(0, 10)]).buffer;
    const cutLocal = new Uint8Array([
      ...GIF_HEAD,
      ...comment,
      0x2c,
      0,
      0,
      0,
      0,
      1,
      0,
      1,
      0,
      0x87,
      1,
      2,
    ]).buffer;
    const unknown = gif(comment, [0x99]);
    const cutExtension = new Uint8Array([...GIF_HEAD, 0x21]).buffer;
    const cutTable = new Uint8Array([...ascii('GIF89a'), 1, 0, 1, 0, 0x87, 0, 0, 1, 2]).buffer;
    for (const input of [
      noTrailer,
      pastEnd,
      cutImage,
      cutData,
      cutLocal,
      unknown,
      cutExtension,
      cutTable,
    ]) {
      expect(stripGifMetadata(input)).toBe(input);
    }
    const notGif = new Uint8Array(ascii('GIF90a1234567')).buffer;
    expect(stripGifMetadata(notGif)).toBe(notGif);
  });

  it('walks the upload cap’s worth of one-byte sub-blocks quickly', () => {
    // A comment of 5 million one-byte sub-blocks: the most blocks a file can hold, every one walked.
    const size = 10 * 1024 * 1024;
    const body = new Uint8Array(size);
    body.set(GIF_HEAD);
    let at = GIF_HEAD.length;
    body.set([0x21, 0xfe], at);
    at += 2;
    const end = size - 1 - IMAGE.length - 1;
    for (; at < end; at += 2) body[at] = 1;
    body[at++] = 0;
    body.set(IMAGE, at);
    at += IMAGE.length;
    body[at++] = 0x3b;
    let out = new ArrayBuffer(0);
    expect(cpuMs(() => (out = stripGifMetadata(body.subarray(0, at).slice().buffer)))).toBeLessThan(
      1000,
    );
    expect(out.byteLength).toBe(GIF_HEAD.length + IMAGE.length + 1);
  });
});

describe('stripImageMetadata', () => {
  it('strips by the sniffed type and leaves anything else as it is', () => {
    const pdf = new Uint8Array(ascii('%PDF-1.7 GPSCAM')).buffer;
    expect(stripImageMetadata('application/pdf', pdf)).toBe(pdf);
    expect(latin1(stripImageMetadata('image/png', fixture('gps.png')))).not.toContain('GPSCAM');
    expect(latin1(stripImageMetadata('image/webp', fixture('gps.webp')))).not.toContain('GPSCAM');
    expect(latin1(stripImageMetadata('image/gif', fixture('gps.gif')))).not.toContain(
      'GPSLatitude',
    );
  });
});
