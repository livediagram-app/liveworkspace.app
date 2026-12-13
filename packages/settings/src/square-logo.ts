// A team's or an organisation's square logo (liveworkspace/docs/specs/003-accounts/accounts.md "The team's logo",
// organisations.md "The organisation's logo"): plain data both sides share. The crop step makes a square PNG or WebP
// data URL of at most SQUARE_LOGO_SIDE pixels and SQUARE_LOGO_MAX_CHARS characters; accounts reads its bytes back
// (`squareLogoProblem`) so a client that skips the crop can't store anything else: no SVG, no other type, no other
// shape.

/** The side the crop step draws at, and the most a stored logo may be. */
export const SQUARE_LOGO_SIDE = 256;
/** The smallest side accounts keeps: under it the page's 56 px badge would blur on a sharp screen. */
export const SQUARE_LOGO_MIN_SIDE = 64;
/** Under the settings row's 16 KB with its JSON (0003_settings.sql), as a brand kit's logo is. */
export const SQUARE_LOGO_MAX_CHARS = 15_000;
/** A save's body at most: the logo and its JSON, with room. */
export const SQUARE_LOGO_BODY_MAX = 24_576;
/** The most a picked file may be before it is cropped. */
export const SQUARE_LOGO_FILE_MAX_BYTES = 5 * 1024 * 1024;
/** The files the crop step takes. */
export const SQUARE_LOGO_FILE_TYPES = [
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/svg+xml',
] as const;

/** The settings scopes the logos are kept under, and their owners. */
export const TEAM_LOGO_SCOPE = 'team-logo';
export const ORGANISATION_LOGO_SCOPE = 'organisation-logo';
export const teamLogoOwner = (teamId: string) => `team:${teamId}`;
export const organisationLogoOwner = (organisationId: string) => `organisation:${organisationId}`;

const PREFIXES = {
  png: 'data:image/png;base64,',
  webp: 'data:image/webp;base64,',
} as const;

type Kind = keyof typeof PREFIXES;

const BASE64 = /^[A-Za-z0-9+/]*={0,2}$/;

/** Whether `value` looks like a stored logo: a PNG or WebP data URL of base64 within the cap. Cheap: no bytes read. */
export function isSquareLogo(value: unknown): value is string {
  if (typeof value !== 'string' || value.length > SQUARE_LOGO_MAX_CHARS) return false;
  const kind = kindOf(value);
  if (!kind) return false;
  const body = value.slice(PREFIXES[kind].length);
  return body.length > 0 && body.length % 4 === 0 && BASE64.test(body);
}

function kindOf(value: string): Kind | null {
  if (value.startsWith(PREFIXES.png)) return 'png';
  if (value.startsWith(PREFIXES.webp)) return 'webp';
  return null;
}

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

/** The first `count` bytes of base64 text (already checked as base64): enough for a picture's header. Decoded here,
 *  so it runs the same in a Worker, a browser and a test, with no `atob`. */
function headBytes(base64: string, count: number): Uint8Array {
  const bytes = new Uint8Array(count);
  let bits = 0;
  let value = 0;
  let at = 0;
  for (let i = 0; i < base64.length && at < count; i++) {
    const digit = ALPHABET.indexOf(base64[i]!);
    if (digit < 0) break;
    value = ((value << 6) | digit) & 0xffffff;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      bytes[at++] = (value >> bits) & 0xff;
    }
  }
  return bytes.slice(0, at);
}

const ascii = (bytes: Uint8Array, at: number, length: number) =>
  String.fromCharCode(...bytes.slice(at, at + length));

const u16le = (b: Uint8Array, at: number) => (b[at] ?? 0) | ((b[at + 1] ?? 0) << 8);
const u24le = (b: Uint8Array, at: number) => u16le(b, at) | ((b[at + 2] ?? 0) << 16);
const u32be = (b: Uint8Array, at: number) =>
  (((b[at] ?? 0) << 24) | ((b[at + 1] ?? 0) << 16) | ((b[at + 2] ?? 0) << 8) | (b[at + 3] ?? 0)) >>>
  0;

/** A PNG's or WebP's size from its header, or null when the bytes are not that type. */
export function pictureSize(
  bytes: Uint8Array,
  kind: Kind,
): { width: number; height: number } | null {
  if (kind === 'png') {
    // The signature, then the IHDR chunk: its width and height, big-endian.
    const signature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
    if (signature.some((byte, i) => bytes[i] !== byte) || ascii(bytes, 12, 4) !== 'IHDR') {
      return null;
    }
    return { width: u32be(bytes, 16), height: u32be(bytes, 20) };
  }
  if (ascii(bytes, 0, 4) !== 'RIFF' || ascii(bytes, 8, 4) !== 'WEBP') return null;
  const chunk = ascii(bytes, 12, 4);
  if (chunk === 'VP8X') {
    // The canvas: 24-bit width and height, each less one.
    return { width: u24le(bytes, 24) + 1, height: u24le(bytes, 27) + 1 };
  }
  if (chunk === 'VP8L') {
    if (bytes[20] !== 0x2f) return null;
    const b1 = bytes[21] ?? 0;
    const b2 = bytes[22] ?? 0;
    const b3 = bytes[23] ?? 0;
    const b4 = bytes[24] ?? 0;
    return {
      width: 1 + (((b2 & 0x3f) << 8) | b1),
      height: 1 + (((b4 & 0x0f) << 10) | (b3 << 2) | ((b2 & 0xc0) >> 6)),
    };
  }
  if (chunk === 'VP8 ') {
    // A key frame's start code, then 14-bit width and height.
    if (bytes[23] !== 0x9d || bytes[24] !== 0x01 || bytes[25] !== 0x2a) return null;
    return { width: u16le(bytes, 26) & 0x3fff, height: u16le(bytes, 28) & 0x3fff };
  }
  return null;
}

export type SquareLogoProblem = 'logo_invalid' | 'logo_too_large';

/** Why accounts won't keep `value` as a logo, or null when it will: a PNG or WebP whose bytes are that type, square,
 *  SQUARE_LOGO_MIN_SIDE to SQUARE_LOGO_SIDE pixels a side, within SQUARE_LOGO_MAX_CHARS. */
export function squareLogoProblem(value: unknown): SquareLogoProblem | null {
  if (typeof value === 'string' && value.length > SQUARE_LOGO_MAX_CHARS && kindOf(value)) {
    return 'logo_too_large';
  }
  if (!isSquareLogo(value)) return 'logo_invalid';
  const kind = kindOf(value)!;
  const size = pictureSize(headBytes(value.slice(PREFIXES[kind].length), 32), kind);
  if (!size || size.width !== size.height) return 'logo_invalid';
  if (size.width < SQUARE_LOGO_MIN_SIDE || size.width > SQUARE_LOGO_SIDE) return 'logo_invalid';
  return null;
}
