import { describe, expect, it } from 'vitest';
import {
  exifOrientation,
  isJpegBytes,
  jpegOrientation,
  orientationAfter,
  orientationSegment,
  pictureOrientation,
  withJpegOrientation,
  type PictureTurn,
} from './orientation';

const SOI = [0xff, 0xd8];
const EOI = [0xff, 0xd9];
const DQT = [0xff, 0xdb, 0x00, 0x04, 0x01, 0x02];
const ICC = [0xff, 0xe2, 0x00, 0x06, 0x49, 0x43, 0x43, 0x5f];
const SOS = [0xff, 0xda, 0x00, 0x04, 0x00, 0x00];
const SCAN = [0x11, 0x22, 0xff, 0x00, 0x33];
const XMP = [0xff, 0xe1, 0x00, 0x06, 0x68, 0x74, 0x74, 0x70];
const bytes = (parts: number[][]) => new Uint8Array(parts.flat());

// A little-endian Exif with one Orientation entry, as a phone writes it.
function littleExif(orientation: number): number[] {
  const payload = [
    ...Array.from('Exif\0\0', (c) => c.charCodeAt(0)),
    0x49,
    0x49,
    0x2a,
    0x00,
    0x08,
    0x00,
    0x00,
    0x00,
    0x01,
    0x00,
    0x12,
    0x01,
    0x03,
    0x00,
    0x01,
    0x00,
    0x00,
    0x00,
    orientation,
    0x00,
    0x00,
    0x00,
    0x00,
    0x00,
    0x00,
    0x00,
  ];
  const len = payload.length + 2;
  return [0xff, 0xe1, len >> 8, len & 0xff, ...payload];
}

describe('orientationAfter', () => {
  it('turns right and left through the four plain orientations', () => {
    expect(orientationAfter(1, 'right')).toBe(6);
    expect(orientationAfter(6, 'right')).toBe(3);
    expect(orientationAfter(3, 'right')).toBe(8);
    expect(orientationAfter(8, 'right')).toBe(1);
    expect(orientationAfter(1, 'left')).toBe(8);
    expect(orientationAfter(8, 'left')).toBe(3);
  });

  it('mirrors left to right, as seen', () => {
    expect(orientationAfter(1, 'flip')).toBe(2);
    expect(orientationAfter(2, 'flip')).toBe(1);
    // A portrait photo (6) mirrored as seen is the transpose (5), not the transverse.
    expect(orientationAfter(6, 'flip')).toBe(5);
    expect(orientationAfter(3, 'flip')).toBe(4);
    expect(orientationAfter(2, 'right')).toBe(7);
    expect(orientationAfter(5, 'right')).toBe(2);
  });

  it('reads anything unknown as 1', () => {
    expect(orientationAfter(0, 'right')).toBe(6);
    expect(orientationAfter(9, 'flip')).toBe(2);
  });

  it('undoes itself: four turns, a left after a right, two flips', () => {
    const turns: PictureTurn[] = ['left', 'right', 'flip'];
    for (let o = 1; o <= 8; o++) {
      let r = o;
      for (let n = 0; n < 4; n++) r = orientationAfter(r, 'right');
      expect(r).toBe(o);
      expect(orientationAfter(orientationAfter(o, 'right'), 'left')).toBe(o);
      expect(orientationAfter(orientationAfter(o, 'flip'), 'flip')).toBe(o);
      for (const t of turns) expect(orientationAfter(o, t)).toBeGreaterThanOrEqual(1);
    }
  });

  it('agrees with turning a picture by hand', () => {
    // Where each corner of a 2×2 picture lands under orientation o (stored to seen), for o = 1..8.
    type Corner = [number, number];
    const seen = (o: number, [x, y]: Corner): Corner => {
      const map: Record<number, (p: Corner) => Corner> = {
        1: ([a, b]) => [a, b],
        2: ([a, b]) => [1 - a, b],
        3: ([a, b]) => [1 - a, 1 - b],
        4: ([a, b]) => [a, 1 - b],
        5: ([a, b]) => [b, a],
        6: ([a, b]) => [1 - b, a],
        7: ([a, b]) => [1 - b, 1 - a],
        8: ([a, b]) => [b, 1 - a],
      };
      return map[o]!([x, y]);
    };
    const act: Record<PictureTurn, (p: Corner) => Corner> = {
      right: ([a, b]) => [1 - b, a],
      left: ([a, b]) => [b, 1 - a],
      flip: ([a, b]) => [1 - a, b],
    };
    const corners: Corner[] = [
      [0, 0],
      [1, 0],
      [0, 1],
    ];
    for (let o = 1; o <= 8; o++)
      for (const t of ['left', 'right', 'flip'] as PictureTurn[])
        for (const c of corners)
          expect(seen(orientationAfter(o, t), c)).toEqual(act[t](seen(o, c)));
  });
});

describe('jpegOrientation', () => {
  it('reads the first Exif, big- or little-endian', () => {
    expect(jpegOrientation(bytes([SOI, orientationSegment(6), DQT, SOS, SCAN, EOI]))).toBe(6);
    expect(jpegOrientation(bytes([SOI, ICC, littleExif(3), DQT, SOS, SCAN, EOI]))).toBe(3);
  });

  it('is 1 with no Exif, a non-Exif APP1, a broken header or bytes that are not a JPEG', () => {
    expect(jpegOrientation(bytes([SOI, DQT, SOS, SCAN, EOI]))).toBe(1);
    expect(jpegOrientation(bytes([SOI, XMP, SOS, SCAN, EOI]))).toBe(1);
    expect(jpegOrientation(bytes([SOI, [0x00, 0x01], SOS]))).toBe(1);
    expect(jpegOrientation(new Uint8Array([0x89, 0x50, 0x4e, 0x47]))).toBe(1);
    expect(jpegOrientation(bytes([SOI, littleExif(1), SOS, SCAN, EOI]))).toBe(1);
  });
});

describe('withJpegOrientation', () => {
  it('writes the tag after SOI and keeps every other byte', () => {
    const src = bytes([SOI, ICC, DQT, SOS, SCAN, EOI]);
    expect(withJpegOrientation(src, 6)).toEqual(
      bytes([SOI, orientationSegment(6), ICC, DQT, SOS, SCAN, EOI]),
    );
  });

  it('replaces the Exif already there, wherever it sits before the scan', () => {
    const src = bytes([SOI, ICC, littleExif(6), XMP, DQT, SOS, SCAN, EOI]);
    expect(withJpegOrientation(src, 3)).toEqual(
      bytes([SOI, orientationSegment(3), ICC, XMP, DQT, SOS, SCAN, EOI]),
    );
    expect(jpegOrientation(withJpegOrientation(src, 3)!)).toBe(3);
  });

  it('writes no Exif for 1, and survives fill bytes and a length-less marker', () => {
    const src = bytes([SOI, orientationSegment(8), [0xff, 0xff, 0xd0], DQT, SOS, SCAN, EOI]);
    expect(withJpegOrientation(src, 1)).toEqual(
      bytes([SOI, [0xff, 0xff, 0xd0], DQT, SOS, SCAN, EOI]),
    );
  });

  it('turns ten times to the same pixels', () => {
    let src = bytes([SOI, DQT, SOS, SCAN, EOI]);
    let o = 1;
    for (let n = 0; n < 10; n++) {
      o = orientationAfter(o, n % 3 === 0 ? 'flip' : 'right');
      src = withJpegOrientation(src, o)!;
    }
    expect(Array.from(src.slice(-[...DQT, ...SOS, ...SCAN, ...EOI].length))).toEqual([
      ...DQT,
      ...SOS,
      ...SCAN,
      ...EOI,
    ]);
    expect(jpegOrientation(src)).toBe(o);
  });

  it('is null for bytes that are not a JPEG or whose header breaks', () => {
    expect(withJpegOrientation(new Uint8Array([0x89, 0x50, 0x4e, 0x47]), 6)).toBeNull();
    expect(withJpegOrientation(bytes([SOI, [0x00]]), 6)).toBeNull();
    expect(withJpegOrientation(bytes([SOI, [0xff, 0xdb, 0x00, 0x40]]), 6)).toBeNull();
    expect(withJpegOrientation(bytes([SOI, [0xff, 0xdb, 0x00, 0x01]]), 6)).toBeNull();
    expect(withJpegOrientation(bytes([SOI, [0xff, 0xdb, 0x00]]), 6)).toBeNull();
    expect(withJpegOrientation(bytes([SOI, [0xff, 0xff]]), 6)).toBeNull();
    expect(withJpegOrientation(bytes([SOI, DQT]), 6)).toBeNull();
  });

  it('knows a JPEG by its start', () => {
    expect(isJpegBytes(bytes([SOI, EOI]))).toBe(true);
    expect(isJpegBytes(new Uint8Array([0xff, 0xd8]))).toBe(false);
  });
});

describe('exifOrientation', () => {
  it('reads a written segment back', () => {
    const seg = orientationSegment(7);
    expect(exifOrientation(new Uint8Array(seg), 4, seg.length)).toBe(7);
  });
});

describe('pictureOrientation', () => {
  const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  const exif = littleExif(8).slice(10);

  it('reads a JPEG from its opening bytes alone, cut off after its Exif', () => {
    const whole = bytes([SOI, littleExif(6), DQT, ICC, SOS, SCAN, EOI]);
    expect(pictureOrientation(whole)).toBe(6);
    expect(pictureOrientation(whole.slice(0, SOI.length + littleExif(6).length + 3))).toBe(6);
  });

  it('reads a PNG’s eXIf, and is 1 for anything else', () => {
    const chunk = [0, 0, 0, exif.length, 0x65, 0x58, 0x49, 0x66, ...exif, 0, 0, 0, 0];
    expect(pictureOrientation(bytes([PNG, chunk]))).toBe(8);
    expect(pictureOrientation(bytes([PNG]))).toBe(1);
    expect(pictureOrientation(bytes([Array.from('GIF89a', (c) => c.charCodeAt(0))]))).toBe(1);
  });
});

// A Worker that imports @liveworkspace/render-png lazily bundles this file behind a lazy initialiser that its static
// importers never run (orientation.ts says why), so a top-level constant here reads undefined in the Worker.
describe('orientation.ts at its top level', () => {
  it('declares functions and types only, never a const, let or var', async () => {
    const { readFileSync } = await import('node:fs');
    const source = readFileSync(new URL('./orientation.ts', import.meta.url), 'utf8');
    expect(source.match(/^(?:export\s+)?(?:const|let|var)\b.*$/gm) ?? []).toEqual([]);
  });
});
