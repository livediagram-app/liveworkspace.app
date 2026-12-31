// A TrueType face read for the picture (docs/specs/030-site/site-picture.md "Type"): its letters' widths, the pairs it
// kerns and each letter's outline, so words wrap where a browser wraps them and are drawn as shapes, needing no font
// where the picture is shown. Reads the static faces Google Fonts serves; a face it cannot read is null.
import { readKerning } from './font-kerning';
import { readSubstitutions, type Substitutions } from './font-substitute';

export type FontFace = {
  family: string;
  weight: number;
  unitsPerEm: number;
  ascent: number;
  descent: number;
  /** The glyph a character draws; 0 when the face lacks it. */
  glyph(code: number): number;
  advance(glyph: number): number;
  kern(left: number, right: number): number;
  joined(glyphs: readonly number[], at: number): { glyph: number; count: number } | null;
  /** The glyph's contours: points in font units, y up. */
  contours(glyph: number): Contour[];
};
export type Point = { x: number; y: number; on: boolean };
export type Contour = Point[];

const MAX_COMPOSITE_DEPTH = 5;

function readName(v: DataView, at: number): string {
  const count = v.getUint16(at + 2);
  const strings = at + v.getUint16(at + 4);
  let found = '';
  for (let i = 0; i < count; i++) {
    const r = at + 6 + i * 12;
    const [platform, id] = [v.getUint16(r), v.getUint16(r + 6)];
    if (platform !== 3 || (id !== 16 && id !== 1) || (id === 1 && found)) continue;
    const from = strings + v.getUint16(r + 10);
    let s = '';
    for (let k = 0; k < v.getUint16(r + 8); k += 2) s += String.fromCharCode(v.getUint16(from + k));
    found = s;
    if (id === 16) break;
  }
  return found;
}

/** The character map: a format 12 table when there is one, else format 4. */
function readCmap(v: DataView, at: number): (code: number) => number {
  let best = 0;
  let format = 0;
  for (let i = 0; i < v.getUint16(at + 2); i++) {
    const sub = at + v.getUint32(at + 4 + i * 8 + 4);
    const f = v.getUint16(sub);
    if ((f === 4 || f === 12) && f > format) [best, format] = [sub, f];
  }
  if (format === 12) {
    const n = v.getUint32(best + 12);
    return (code) => {
      let [lo, hi] = [0, n - 1];
      while (lo <= hi) {
        const mid = (lo + hi) >> 1;
        const g = best + 16 + mid * 12;
        if (code < v.getUint32(g)) hi = mid - 1;
        else if (code > v.getUint32(g + 4)) lo = mid + 1;
        else return v.getUint32(g + 8) + code - v.getUint32(g);
      }
      return 0;
    };
  }
  if (format !== 4) return () => 0;
  const segs = v.getUint16(best + 6) / 2;
  const ends = best + 14;
  const starts = ends + segs * 2 + 2;
  return (code) => {
    if (code > 0xffff) return 0;
    for (let i = 0; i < segs; i++) {
      if (code > v.getUint16(ends + i * 2)) continue;
      const start = v.getUint16(starts + i * 2);
      if (code < start) return 0;
      const delta = v.getUint16(starts + segs * 2 + i * 2);
      const rangeAt = starts + segs * 4 + i * 2;
      const range = v.getUint16(rangeAt);
      if (range === 0) return (code + delta) & 0xffff;
      const g = v.getUint16(rangeAt + range + (code - start) * 2);
      return g === 0 ? 0 : (g + delta) & 0xffff;
    }
    return 0;
  };
}

/** A simple glyph's contours at `at`, past its header. */
function simpleGlyph(v: DataView, at: number, contours: number): Contour[] {
  const ends: number[] = [];
  let p = at + 10;
  for (let i = 0; i < contours; i++, p += 2) ends.push(v.getUint16(p));
  p += 2 + v.getUint16(p);
  const n = (ends[ends.length - 1] ?? -1) + 1;
  const flags: number[] = [];
  while (flags.length < n) {
    const f = v.getUint8(p++);
    flags.push(f);
    if (f & 8) for (let r = v.getUint8(p++); r > 0; r--) flags.push(f);
  }
  const axis = (short: number, same: number): number[] => {
    let value = 0;
    return flags.slice(0, n).map((f) => {
      if (f & short) value += f & same ? v.getUint8(p++) : -v.getUint8(p++);
      else if (!(f & same)) {
        value += v.getInt16(p);
        p += 2;
      }
      return value;
    });
  };
  const xs = axis(2, 16);
  const ys = axis(4, 32);
  let from = 0;
  return ends.map((end) => {
    const c = flags
      .slice(from, end + 1)
      .map((f, i) => ({ x: xs[from + i]!, y: ys[from + i]!, on: (f & 1) === 1 }));
    from = end + 1;
    return c;
  });
}

export function readFont(bytes: Uint8Array): FontFace | null {
  try {
    return parseFont(bytes);
  } catch {
    return null;
  }
}

function parseFont(bytes: Uint8Array): FontFace | null {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const tables = new Map<string, number>();
  for (let i = 0; i < v.getUint16(4); i++) {
    const r = 12 + i * 16;
    tables.set(String.fromCharCode(...bytes.subarray(r, r + 4)), v.getUint32(r + 8));
  }
  const need = ['head', 'hhea', 'hmtx', 'maxp', 'cmap', 'loca', 'glyf', 'name', 'OS/2'];
  if (need.some((t) => !tables.has(t))) return null;
  const at = (t: string) => tables.get(t)!;
  const unitsPerEm = v.getUint16(at('head') + 18);
  const longLoca = v.getInt16(at('head') + 50) === 1;
  const glyphs = v.getUint16(at('maxp') + 4);
  const metrics = v.getUint16(at('hhea') + 34);
  const typo = (v.getUint16(at('OS/2') + 62) & 128) !== 0;
  const glyphOf = readCmap(v, at('cmap'));
  const kern = tables.has('GPOS') ? readKerning(v, at('GPOS')) : () => 0;
  const swaps: Substitutions = tables.has('GSUB')
    ? readSubstitutions(v, at('GSUB'))
    : { one: (g) => g, joined: () => null };
  const place = (g: number) =>
    longLoca ? v.getUint32(at('loca') + g * 4) : v.getUint16(at('loca') + g * 2) * 2;

  // A file cut short is no face: its letters are read as they are drawn, long after this.
  if (at('glyf') + place(glyphs) > bytes.byteLength) return null;
  if (at('hmtx') + metrics * 4 > bytes.byteLength) return null;

  const contours = (g: number, depth = 0): Contour[] => {
    if (g >= glyphs || place(g) === place(g + 1) || depth > MAX_COMPOSITE_DEPTH) return [];
    const from = at('glyf') + place(g);
    const count = v.getInt16(from);
    return count >= 0 ? simpleGlyph(v, from, count) : composite(from, depth);
  };
  /** A glyph made of others (an accented letter), each moved and scaled into place. */
  const composite = (from: number, depth: number): Contour[] => {
    const out: Contour[] = [];
    const f2 = (p: number) => v.getInt16(p) / 16384;
    let p = from + 10;
    for (;;) {
      const flags = v.getUint16(p);
      const part = v.getUint16(p + 2);
      p += 4;
      const words = flags & 1;
      const dx = words ? v.getInt16(p) : v.getInt8(p);
      const dy = words ? v.getInt16(p + 2) : v.getInt8(p + 1);
      p += words ? 4 : 2;
      let [a, b, c, d] = [1, 0, 0, 1];
      if (flags & 8) {
        a = d = f2(p);
        p += 2;
      } else if (flags & 64) {
        [a, d] = [f2(p), f2(p + 2)];
        p += 4;
      } else if (flags & 128) {
        [a, b, c, d] = [f2(p), f2(p + 2), f2(p + 4), f2(p + 6)];
        p += 8;
      }
      const [mx, my] = flags & 2 ? [dx, dy] : [0, 0];
      for (const contour of contours(part, depth + 1))
        out.push(
          contour.map((q) => ({
            x: q.x * a + q.y * c + mx,
            y: q.x * b + q.y * d + my,
            on: q.on,
          })),
        );
      if (!(flags & 32)) return out;
    }
  };
  return {
    family: readName(v, at('name')),
    weight: v.getUint16(at('OS/2') + 4),
    unitsPerEm,
    ascent: v.getInt16(typo ? at('OS/2') + 68 : at('hhea') + 4),
    descent: -v.getInt16(typo ? at('OS/2') + 70 : at('hhea') + 6),
    glyph: (code) => swaps.one(glyphOf(code)),
    joined: (glyphs, i) => swaps.joined(glyphs, i),
    advance: (g) => v.getUint16(at('hmtx') + Math.min(g, metrics - 1) * 4),
    kern,
    contours: (g) => contours(g),
  };
}
