// The glyphs a face swaps in on its own (its GSUB `rvrn`, `rlig` and `liga` features), as a browser applies them: a
// variable face's own form at a weight (Fraunces' plain ampersand), and letters joined into one ("ffi").
import { lookupsOf, readCoverage } from './font-tables';

type Ligature = { rest: number[]; glyph: number };
export type Substitutions = {
  /** The glyph drawn for `glyph`. */
  one(glyph: number): number;
  /** The joined glyph the letters from `at` make and how many of them it takes, or null. */
  joined(glyphs: readonly number[], at: number): { glyph: number; count: number } | null;
};

function singles(v: DataView, at: number): (glyph: number) => number | null {
  const covered = readCoverage(v, at + v.getUint16(at + 2));
  const format = v.getUint16(at);
  return (g) => {
    const i = covered(g);
    if (i < 0) return null;
    return format === 1 ? (g + v.getInt16(at + 4)) & 0xffff : v.getUint16(at + 6 + i * 2);
  };
}

function ligatures(v: DataView, at: number): (glyph: number) => Ligature[] {
  const covered = readCoverage(v, at + v.getUint16(at + 2));
  return (g) => {
    const i = covered(g);
    if (i < 0) return [];
    const set = at + v.getUint16(at + 6 + i * 2);
    return Array.from({ length: v.getUint16(set) }, (_, k) => {
      const l = set + v.getUint16(set + 2 + k * 2);
      const count = v.getUint16(l + 2);
      return {
        glyph: v.getUint16(l),
        rest: Array.from({ length: Math.max(0, count - 1) }, (_x, n) => v.getUint16(l + 4 + n * 2)),
      };
    });
  };
}

export function readSubstitutions(v: DataView, gsub: number): Substitutions {
  const swaps = lookupsOf(v, gsub, ['rvrn'])
    .flat()
    .filter((t) => t.kind === 1)
    .map((t) => singles(v, t.at));
  const joins = lookupsOf(v, gsub, ['rlig', 'liga'])
    .flat()
    .filter((t) => t.kind === 4)
    .map((t) => ligatures(v, t.at));
  const known = new Map<number, Ligature[]>();
  const from = (g: number): Ligature[] => {
    let list = known.get(g);
    if (!list) known.set(g, (list = joins.flatMap((j) => j(g))));
    return list;
  };
  return {
    one: (g) => {
      for (const swap of swaps) {
        const to = swap(g);
        if (to !== null) return to;
      }
      return g;
    },
    joined: (glyphs, at) => {
      const hit = from(glyphs[at]!).find((l) => l.rest.every((g, i) => glyphs[at + 1 + i] === g));
      return hit ? { glyph: hit.glyph, count: hit.rest.length + 1 } : null;
    },
  };
}
