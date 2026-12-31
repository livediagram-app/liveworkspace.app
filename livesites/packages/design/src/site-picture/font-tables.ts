// What a face's positioning and substitution tables share (OpenType GPOS and GSUB): which glyphs a rule covers, and the
// rules a feature turns on.

export type Coverage = (glyph: number) => number;

/** A glyph's place among those a rule covers, or -1. */
export function readCoverage(v: DataView, at: number): Coverage {
  const format = v.getUint16(at);
  const n = v.getUint16(at + 2);
  const find = (glyph: number, size: number, read: (p: number) => number | null): number => {
    let [lo, hi] = [0, n - 1];
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      const p = at + 4 + mid * size;
      if (glyph < v.getUint16(p)) hi = mid - 1;
      else {
        const got = read(p);
        if (got !== null) return got < 0 ? mid : got;
        lo = mid + 1;
      }
    }
    return -1;
  };
  if (format === 1) return (g) => find(g, 2, (p) => (v.getUint16(p) === g ? -1 : null));
  return (g) =>
    find(g, 6, (p) => (g <= v.getUint16(p + 2) ? v.getUint16(p + 4) + g - v.getUint16(p) : null));
}

/** The subtables of each lookup the features `tags` turn on, in the table's order, an extension read through. */
export function lookupsOf(
  v: DataView,
  table: number,
  tags: readonly string[],
): { kind: number; at: number }[][] {
  // An extension's own lookup type: 9 in GPOS, 7 in GSUB.
  const features = table + v.getUint16(table + 6);
  const lookups = table + v.getUint16(table + 8);
  const wanted = new Set<number>();
  for (let i = 0; i < v.getUint16(features); i++) {
    const r = features + 2 + i * 6;
    const tag = String.fromCharCode(...[0, 1, 2, 3].map((k) => v.getUint8(r + k)));
    if (!tags.includes(tag)) continue;
    const f = features + v.getUint16(r + 4);
    for (let k = 0; k < v.getUint16(f + 2); k++) wanted.add(v.getUint16(f + 4 + k * 2));
  }
  return [...wanted]
    .sort((a, b) => a - b)
    .map((i) => {
      const l = lookups + v.getUint16(lookups + 2 + i * 2);
      const type = v.getUint16(l);
      return Array.from({ length: v.getUint16(l + 4) }, (_, k) => {
        const at = l + v.getUint16(l + 6 + k * 2);
        return type === 9 || (type === 7 && v.getUint16(at) === 1)
          ? { kind: v.getUint16(at + 2), at: at + v.getUint32(at + 4) }
          : { kind: type, at };
      });
    });
}
