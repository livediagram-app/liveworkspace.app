// The pairs a face kerns (its GPOS `kern` feature: pair adjustments, by pair and by class), as a browser applies them:
// "To" and "We" sit closer than their widths alone, and a heading set large would wrap elsewhere without it.

import { lookupsOf, readCoverage } from './font-tables';

function readClasses(v: DataView, at: number): (glyph: number) => number {
  if (v.getUint16(at) === 1) {
    const first = v.getUint16(at + 2);
    const n = v.getUint16(at + 4);
    return (g) => (g >= first && g < first + n ? v.getUint16(at + 6 + (g - first) * 2) : 0);
  }
  const n = v.getUint16(at + 2);
  return (g) => {
    let [lo, hi] = [0, n - 1];
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      const p = at + 4 + mid * 6;
      if (g < v.getUint16(p)) hi = mid - 1;
      else if (g > v.getUint16(p + 2)) lo = mid + 1;
      else return v.getUint16(p + 4);
    }
    return 0;
  };
}

const bits = (n: number) => {
  let c = 0;
  for (let x = n; x; x >>= 1) c += x & 1;
  return c;
};

type Pair = (left: number, right: number) => number | null;

/** One pair-adjustment subtable: how much the left glyph's advance changes before the right one; null for neither. */
function readPairs(v: DataView, at: number): Pair {
  const format = v.getUint16(at);
  const covered = readCoverage(v, at + v.getUint16(at + 2));
  const [f1, f2] = [v.getUint16(at + 4), v.getUint16(at + 6)];
  const size = (bits(f1) + bits(f2)) * 2;
  // The advance is the third of the value's fields, after its x and y placement.
  const advance = (p: number) => (f1 & 4 ? v.getInt16(p + bits(f1 & 3) * 2) : 0);
  if (format === 1)
    return (l, r) => {
      const i = covered(l);
      if (i < 0) return null;
      const set = at + v.getUint16(at + 10 + i * 2);
      let [lo, hi] = [0, v.getUint16(set) - 1];
      while (lo <= hi) {
        const mid = (lo + hi) >> 1;
        const p = set + 2 + mid * (2 + size);
        const g = v.getUint16(p);
        if (g === r) return advance(p + 2);
        if (r < g) hi = mid - 1;
        else lo = mid + 1;
      }
      return null;
    };
  const left = readClasses(v, at + v.getUint16(at + 8));
  const right = readClasses(v, at + v.getUint16(at + 10));
  const across = v.getUint16(at + 14);
  return (l, r) =>
    covered(l) < 0 ? null : advance(at + 16 + (left(l) * across + right(r)) * size);
}

export function readKerning(v: DataView, gpos: number): (left: number, right: number) => number {
  const tables = lookupsOf(v, gpos, ['kern'])
    .map((subs) => subs.filter((t) => t.kind === 2).map((t) => readPairs(v, t.at)))
    .filter((subs) => subs.length > 0);
  if (tables.length === 0) return () => 0;
  const known = new Map<number, number>();
  return (left, right) => {
    const key = left * 65536 + right;
    let total = known.get(key);
    if (total === undefined) {
      total = 0;
      for (const subs of tables)
        for (const pair of subs) {
          const got = pair(left, right);
          if (got !== null) {
            total += got;
            break;
          }
        }
      known.set(key, total);
    }
    return total;
  };
}
