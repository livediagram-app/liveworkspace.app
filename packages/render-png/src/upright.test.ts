import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { inflateSync } from 'node:zlib';
import { withJpegOrientation } from '@liveworkspace/media/orientation';
import { describe, expect, it } from 'vitest';
import { createPngRenderer } from './index';
import { pictureSvg } from './picture';
import { uprightPictures } from './upright';

// liveworkspace/docs/specs/013-export/vector-pdf.md "Pictures stay pictures": a phone's portrait photo stands up in a
// PNG as it does in the browser.
const require = createRequire(import.meta.url);
const renderer = createPngRenderer({
  wasm: () => readFile(require.resolve('@resvg/resvg-wasm/index_bg.wasm')),
  font: async () =>
    new Uint8Array(await readFile(new URL('../fonts/Inter-Regular.ttf', import.meta.url))),
  bold: async () =>
    new Uint8Array(await readFile(new URL('../fonts/Inter-Bold.otf', import.meta.url))),
});

// 32 x 16: red and green on top, blue and white below.
const JPEG = Uint8Array.from(
  atob(
    '/9j/2wBDAA0JCgsKCA0LCgsODg0PEyAVExISEyccHhcgLikxMC4pLSwzOko+MzZGNywtQFdBRkxOUlNSMj5aYVpQYEpRUk//2wBDAQ4ODhMREyYVFSZPNS01T09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT0//wAARCAAQACADASIAAhEBAxEB/8QAFwABAQEBAAAAAAAAAAAAAAAAAAcFBv/EABQQAQAAAAAAAAAAAAAAAAAAAAD/xAAVAQEBAAAAAAAAAAAAAAAAAAAFBv/EABwRAAEEAwEAAAAAAAAAAAAAAAAVFmPhYqGi4v/aAAwDAQACEQMRAD8A58YQYac3Poec0XVFLFAEek56sgkOTVn/2Q==',
  ),
  (c) => c.charCodeAt(0),
);
const oriented = (orientation: number) => withJpegOrientation(JPEG, orientation)!;
const dataUrl = (bytes: Uint8Array, type = 'image/jpeg') =>
  `data:${type};base64,${btoa(String.fromCharCode(...bytes))}`;

// An 8-bit RGBA PNG's pixel, by its colour's letter.
function reader(png: Uint8Array): (x: number, y: number) => string {
  const v = new DataView(png.buffer, png.byteOffset, png.byteLength);
  const width = v.getUint32(16);
  const data: Uint8Array[] = [];
  for (let at = 8; at < png.length; at += 12 + v.getUint32(at))
    if (String.fromCharCode(...png.subarray(at + 4, at + 8)) === 'IDAT')
      data.push(png.subarray(at + 8, at + 8 + v.getUint32(at)));
  const raw = inflateSync(Buffer.concat(data));
  const stride = width * 4;
  const out = new Uint8Array((raw.length / (stride + 1)) * stride);
  for (let y = 0; y * (stride + 1) < raw.length; y++) {
    const filter = raw[y * (stride + 1)]!;
    for (let i = 0; i < stride; i++) {
      const a = i >= 4 ? out[y * stride + i - 4]! : 0;
      const b = y > 0 ? out[(y - 1) * stride + i]! : 0;
      const c = i >= 4 && y > 0 ? out[(y - 1) * stride + i - 4]! : 0;
      const [pa, pb, pc] = [Math.abs(b - c), Math.abs(a - c), Math.abs(a + b - 2 * c)];
      const paeth = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      const guess = [0, a, b, (a + b) >> 1, paeth][filter]!;
      out[y * stride + i] = raw[y * (stride + 1) + 1 + i]! + guess;
    }
  }
  return (x, y) => {
    const [r, g, b, alpha] = out.subarray((y * width + x) * 4, (y * width + x) * 4 + 4);
    if (alpha! < 128) return '.';
    if (r! > 128 && g! > 128 && b! > 128) return 'W';
    return r! > 128 ? 'R' : g! > 128 ? 'G' : 'B';
  };
}

// The four corners' colours, read across then down.
async function corners(svg: string, width: number, height: number): Promise<string> {
  const { png } = await renderer.renderPng(svg);
  const at = reader(png);
  return at(3, 3) + at(width - 4, 3) + at(3, height - 4) + at(width - 4, height - 4);
}

describe('pictures with an Orientation', () => {
  it.each([
    [1, 'RGBW'],
    [2, 'GRWB'],
    [3, 'WBGR'],
    [4, 'BWRG'],
    [5, 'RBGW'],
    [6, 'BRWG'],
    [7, 'WGBR'],
    [8, 'GWRB'],
  ])('%i is drawn as a browser shows it', async (orientation, seen) => {
    const [w, h] = orientation > 4 ? [16, 32] : [32, 16];
    expect(await corners(pictureSvg(oriented(orientation), 'image/jpeg', w, h), w, h)).toBe(seen);
  });

  it('keeps where it sits, its fit and what is around it', async () => {
    const draw = (aspect: string) =>
      `<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><defs><clipPath id="c"><rect x="4" y="4" width="32" height="32"/></clipPath></defs>` +
      `<image x="4" y="4" width="32" height="32" preserveAspectRatio="${aspect}" href="${dataUrl(oriented(6))}" clip-path="url(#c)"><title>A photo</title></image></svg>`;
    // 16 x 32 upright, against the box's left edge, then its right.
    const left = reader((await renderer.renderPng(draw('xMinYMid meet'))).png);
    expect([left(7, 7), left(17, 7), left(7, 32), left(30, 20)]).toEqual(['B', 'R', 'W', '.']);
    const right = reader((await renderer.renderPng(draw('xMaxYMid meet'))).png);
    expect([right(10, 20), right(23, 7), right(33, 7)]).toEqual(['.', 'B', 'R']);
    // Sliced to its top: only the upright picture's upper half shows.
    const top = reader((await renderer.renderPng(draw('xMidYMin slice'))).png);
    expect([top(7, 7), top(32, 7), top(7, 32), top(32, 32), top(1, 1)]).toEqual([
      'B',
      'R',
      'B',
      'R',
      '.',
    ]);
  });

  it('leaves everything else exactly as it was', () => {
    const image = (attributes: string) => `<svg><image ${attributes}/></svg>`;
    for (const svg of [
      '<svg><rect width="4" height="4"/></svg>',
      image(`width="32" height="16" href="${dataUrl(JPEG)}"`),
      image('width="32" height="16" href="data:image/gif;base64,R0lGODlh"'),
      image('width="32" height="16" href="data:image/png;base64,%%%"'),
      image('width="32" height="16"><title>data:image/ alone</title'),
      // A size that is no plain number, or none.
      image(`width="100%" height="16" href="${dataUrl(oriented(6))}"`),
      image(`x="left" width="32" height="16" href="${dataUrl(oriented(6))}"`),
      image(`width="32" href="${dataUrl(oriented(6))}"`),
    ])
      expect(uprightPictures(svg)).toBe(svg);
  });

  it.each([
    [2, 'xMaxYMax'],
    [3, 'xMaxYMin'],
    [4, 'xMinYMin'],
    [5, 'xMaxYMin'],
    [6, 'xMaxYMax'],
    [7, 'xMinYMax'],
    [8, 'xMinYMin'],
  ])('%i keeps a fit to the lower left there', (orientation, stored) => {
    const href = dataUrl(oriented(orientation));
    const image = `<image width="9" height="9" preserveAspectRatio="xMinYMax meet" href="${href}"/>`;
    expect(uprightPictures(image)).toContain(`preserveAspectRatio="${stored} meet"`);
  });

  it('reads an xlink href, single quotes and an odd fit', () => {
    const out = uprightPictures(
      `<image width='32' height='16' preserveAspectRatio='none' xlink:href='${dataUrl(oriented(3))}'/>`,
    );
    expect(out).toContain('transform="matrix(-1 0 0 -1 32 16)" preserveAspectRatio="none" href="');
  });
});
