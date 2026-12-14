import { describe, expect, it } from 'vitest';
import {
  isSquareLogo,
  organisationLogoOwner,
  pictureSize,
  SQUARE_LOGO_MAX_CHARS,
  squareLogoProblem,
  teamLogoOwner,
} from './square-logo';

// The square logo both sides share (liveworkspace/docs/specs/003-accounts/accounts.md "The team's logo"): only a square
// PNG or WebP of 64 to 256 pixels, whose bytes are that type, within the cap.

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
/** Bytes as base64, padded: no `btoa`, so it runs where the package's types do. */
function b64(bytes: number[]): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const [a = 0, b = 0, c = 0] = bytes.slice(i, i + 3);
    const n = (a << 16) | (b << 8) | c;
    const left = bytes.length - i;
    out += ALPHABET[(n >> 18) & 63]! + ALPHABET[(n >> 12) & 63]!;
    out += left > 1 ? ALPHABET[(n >> 6) & 63]! : '=';
    out += left > 2 ? ALPHABET[n & 63]! : '=';
  }
  return out;
}
const ascii = (s: string) => [...s].map((c) => c.charCodeAt(0));
const be32 = (n: number) => [(n >>> 24) & 0xff, (n >>> 16) & 0xff, (n >>> 8) & 0xff, n & 0xff];
const le16 = (n: number) => [n & 0xff, (n >> 8) & 0xff];
const le24 = (n: number) => [n & 0xff, (n >> 8) & 0xff, (n >> 16) & 0xff];
const pad = (bytes: number[], to = 48) => [
  ...bytes,
  ...new Array<number>(Math.max(0, to - bytes.length)).fill(0),
];

const pngBytes = (w: number, h = w) =>
  pad([
    0x89,
    0x50,
    0x4e,
    0x47,
    0x0d,
    0x0a,
    0x1a,
    0x0a,
    ...be32(13),
    ...ascii('IHDR'),
    ...be32(w),
    ...be32(h),
  ]);
const riff = (chunk: string, body: number[]) =>
  pad([...ascii('RIFF'), 0, 0, 0, 0, ...ascii('WEBP'), ...ascii(chunk), 0, 0, 0, 0, ...body]);
// VP8X: flags and reserved, then the canvas's width and height, each less one.
const vp8x = (w: number, h = w) => riff('VP8X', [0, 0, 0, 0, ...le24(w - 1), ...le24(h - 1)]);
// VP8L: its signature, then 14-bit width and height less one, packed.
function vp8l(w: number, h = w) {
  const bits = (w - 1) | ((h - 1) << 14);
  return riff('VP8L', [
    0x2f,
    bits & 0xff,
    (bits >> 8) & 0xff,
    (bits >> 16) & 0xff,
    (bits >> 24) & 0xff,
  ]);
}
// VP8: a key frame's tag, its start code, then the width and height.
const vp8 = (w: number, h = w) => riff('VP8 ', [0, 0, 0, 0x9d, 0x01, 0x2a, ...le16(w), ...le16(h)]);

const PNG = (w: number, h = w) => `data:image/png;base64,${b64(pngBytes(w, h))}`;
const WEBP = (bytes: number[]) => `data:image/webp;base64,${b64(bytes)}`;

describe('pictureSize', () => {
  it('reads a PNG’s and each kind of WebP’s size from its header', () => {
    expect(pictureSize(new Uint8Array(pngBytes(256, 128)), 'png')).toEqual({
      width: 256,
      height: 128,
    });
    expect(pictureSize(new Uint8Array(vp8x(200, 100)), 'webp')).toEqual({
      width: 200,
      height: 100,
    });
    expect(pictureSize(new Uint8Array(vp8l(256, 64)), 'webp')).toEqual({ width: 256, height: 64 });
    expect(pictureSize(new Uint8Array(vp8(128)), 'webp')).toEqual({ width: 128, height: 128 });
  });

  it('answers null for bytes that are not the type they say', () => {
    expect(pictureSize(new Uint8Array(vp8x(64)), 'png')).toBeNull();
    expect(pictureSize(new Uint8Array(pngBytes(64)), 'webp')).toBeNull();
    expect(pictureSize(new Uint8Array(riff('VP8L', [0x00])), 'webp')).toBeNull();
    expect(pictureSize(new Uint8Array(riff('VP8 ', [0, 0, 0, 1, 2, 3])), 'webp')).toBeNull();
    expect(pictureSize(new Uint8Array(riff('ALPH', [])), 'webp')).toBeNull();
  });
});

describe('squareLogoProblem', () => {
  it('keeps a square PNG or WebP of 64 to 256 pixels', () => {
    for (const logo of [PNG(256), PNG(64), WEBP(vp8x(256)), WEBP(vp8l(128)), WEBP(vp8(192))]) {
      expect(squareLogoProblem(logo)).toBeNull();
      expect(isSquareLogo(logo)).toBe(true);
    }
  });

  it('refuses another type, another shape or size, and bytes that lie about their type', () => {
    const svg = `data:image/svg+xml;base64,${b64(ascii('<svg onload="alert(1)"/>'))}`;
    const jpeg = `data:image/jpeg;base64,${b64(pad([0xff, 0xd8, 0xff]))}`;
    for (const logo of [
      svg,
      jpeg,
      PNG(256, 255),
      PNG(63),
      PNG(257),
      WEBP(pngBytes(256)),
      `data:image/png;base64,${b64(vp8x(256))}`,
      'data:image/png;base64,',
      'data:image/png;base64,abc',
      'data:image/png;base64,ab!d',
      null,
      42,
    ]) {
      expect(squareLogoProblem(logo)).toBe('logo_invalid');
    }
  });

  it('says a PNG or WebP over the cap is too large', () => {
    const long = `${PNG(256)}${'A'.repeat(SQUARE_LOGO_MAX_CHARS)}`;
    expect(squareLogoProblem(long)).toBe('logo_too_large');
    expect(isSquareLogo(long)).toBe(false);
  });
});

it('keeps each logo under its owner’s own settings owner', () => {
  expect(teamLogoOwner('t1')).toBe('team:t1');
  expect(organisationLogoOwner('org_1')).toBe('organisation:org_1');
});
