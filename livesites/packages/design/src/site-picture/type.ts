// The faces a picture sets its words in (docs/specs/030-site/site-picture.md "Type"): the face an element's family and
// weight name, a word's width in it, and its letters as one path. A family whose file did not come is set in the face
// of another that did, else by rough widths as plain SVG text, so a picture never loses its words.
import { SITE_FONTS, type SiteFont } from '../site/fonts';
import type { Contour, FontFace } from './font-file';

export type TypeStyle = {
  /** The CSS family list. */
  family: string;
  weight: number;
  size: number;
  /** Letter spacing in px. */
  spacing: number;
  italic: boolean;
};
export type FaceWanted = { font: SiteFont; weight: number };

const BY_FAMILY = new Map(SITE_FONTS.map((f) => [f.family.toLowerCase(), f]));

/** The site's font a CSS family list names first. */
export function siteFontOf(family: string): SiteFont | null {
  const first = family
    .split(',')[0]!
    .trim()
    .replace(/^['"]|['"]$/g, '');
  return BY_FAMILY.get(first.toLowerCase()) ?? null;
}

/** The site font words in a CSS family list are drawn in: the one it names, else one of the same character for a face of
 *  the visitor's own machine (Georgia, a monospaced one), which a picture has no copy of. */
export function drawnFont(family: string): SiteFont {
  const named = siteFontOf(family);
  if (named) return named;
  const like = /monospace/.test(family)
    ? 'IBM Plex Mono'
    : /(?:^|[\s,])(?:ui-)?serif/.test(family)
      ? 'Source Serif 4'
      : 'Inter';
  return siteFontOf(like)!;
}

/** The loaded weight CSS picks for `weight`: from 400 to 500 a near one first, then lighter under it, heavier over. */
export function matchWeight(weights: readonly number[], weight: number): number {
  const sorted = [...weights].sort((a, b) => a - b);
  if (sorted.includes(weight)) return weight;
  const under = sorted.filter((w) => w < weight).reverse();
  const over = sorted.filter((w) => w > weight);
  const near = weight >= 400 && weight <= 500 ? over.filter((w) => w <= 500) : [];
  const order = weight > 500 ? [...over, ...under] : [...near, ...under, ...over];
  return order[0] ?? 400;
}

const r1 = (n: number) => Math.round(n * 10) / 10;
const r2 = (n: number) => Math.round(n * 100) / 100;

/** A contour as path commands relative to the point before it, at `k` px a unit, y down; `from` is the pen's place. */
function contourPath(c: Contour, k: number, slant: number, pen: { x: number; y: number }): string {
  if (c.length < 2) return '';
  const pt = (p: { x: number; y: number }) => ({ x: (p.x + p.y * slant) * k, y: -p.y * k });
  // Start on the curve: the first point on it, else the middle of the first two.
  const at = c.findIndex((p) => p.on);
  const middle = { x: (c[0]!.x + c[1]!.x) / 2, y: (c[0]!.y + c[1]!.y) / 2, on: true };
  const pts = at < 0 ? [middle, ...c.slice(1), c[0]!] : [...c.slice(at), ...c.slice(0, at)];
  const first = pt(pts[0]!);
  // Rounded as it goes, from where the rounded pen is, so no error builds up along a contour.
  const to = (p: { x: number; y: number }) => {
    const d = { x: r2(p.x - pen.x), y: r2(p.y - pen.y) };
    return { ...d, s: `${d.x}${d.y < 0 ? '' : ' '}${d.y}` };
  };
  const move = to(first);
  pen.x += move.x;
  pen.y += move.y;
  const home = { ...pen };
  let out = `m${move.s}`;
  const rest = pts.slice(1);
  for (let i = 0; i < rest.length; i++) {
    const p = pt(rest[i]!);
    if (rest[i]!.on) {
      const d = to(p);
      pen.x += d.x;
      pen.y += d.y;
      out += `l${d.s}`;
      continue;
    }
    const next = rest[i + 1];
    let end = first;
    if (next) {
      const n = pt(next);
      end = next.on ? n : { x: (p.x + n.x) / 2, y: (p.y + n.y) / 2 };
      if (next.on) i++;
    }
    const [ctl, d] = [to(p), to(end)];
    pen.x += d.x;
    pen.y += d.y;
    out += `q${ctl.s} ${d.s}`;
  }
  pen.x = home.x;
  pen.y = home.y;
  return `${out}z`;
}

/** Rough letter widths in ems, for words with no face at all. */
function roughWidth(ch: string): number {
  if (ch === ' ' || "ijl.,:;'|!".includes(ch)) return 0.27;
  if ('mwMW'.includes(ch)) return 0.85;
  if (ch >= 'A' && ch <= 'Z') return 0.68;
  return ch.charCodeAt(0) > 0x2e80 ? 1 : 0.55;
}

/** A browser slants a face with no italic of its own by about this much. */
const SLANT = 0.21;

export type Typesetter = ReturnType<typeof createTypesetter>;

export function createTypesetter() {
  let faces: readonly FontFace[] = [];
  const byKey = new Map<string, FontFace | null>();
  const glyphPaths = new Map<string, { d: string; x: number; y: number }>();
  const missing = new Set<string>();

  const faceFor = (family: string, weight: number): FontFace | null => {
    const key = `${weight}|${family}`;
    const held = byKey.get(key);
    if (held !== undefined) return held;
    const font = drawnFont(family);
    const own = faces.filter((f) => f.family.startsWith(font.family));
    const from = own.length ? own : faces.filter((f) => f.family.startsWith('Inter'));
    const among = from.length ? from : faces;
    const w = matchWeight(
      among.map((f) => f.weight),
      weight,
    );
    const found = among.find((f) => f.weight === w) ?? among[0] ?? null;
    byKey.set(key, found);
    return found;
  };

  /** The face that has `code`: the element's, else any other that came. */
  const faceWith = (main: FontFace, code: number): FontFace =>
    main.glyph(code) ? main : (faces.find((f) => f.glyph(code)) ?? main);

  /** Each letter's face, glyph and place along the line. */
  const place = (text: string, t: TypeStyle) => {
    const main = faceFor(t.family, t.weight);
    const out: { ch: string; face: FontFace; glyph: number; x: number }[] = [];
    let x = 0;
    if (!main) {
      for (const ch of text) x += roughWidth(ch) * t.size + t.spacing;
      return { width: x, letters: null };
    }
    const chars = [...text];
    const set = chars.map((ch) => faceWith(main, ch.codePointAt(0)!));
    const glyphs = chars.map((ch, i) => set[i]!.glyph(ch.codePointAt(0)!));
    for (let i = 0; i < chars.length;) {
      const face = set[i]!;
      const k = t.size / face.unitsPerEm;
      // Letters set apart are never joined, as in a browser.
      const join = t.spacing === 0 ? face.joined(glyphs, i) : null;
      const held = join && set.slice(i, i + join.count).every((f) => f === face) ? join : null;
      const glyph = held?.glyph ?? glyphs[i]!;
      const before = out[out.length - 1];
      if (before?.face === face) x += face.kern(before.glyph, glyph) * k;
      out.push({ ch: chars[i]!, face, glyph, x });
      x += face.advance(glyph) * k + t.spacing;
      i += held?.count ?? 1;
    }
    return { width: x, letters: out };
  };

  const widths = new Map<string, number>();
  const keyOf = (t: TypeStyle) => `${t.size}|${t.weight}|${t.spacing}|${t.family}|`;
  return {
    /** The faces to set words in, before anything is measured. */
    load(given: readonly FontFace[]): void {
      faces = given;
      for (const kept of [byKey, widths, glyphPaths]) kept.clear();
    },
    /** The characters no face had, drawn as an empty box. */
    missing,
    width(text: string, t: TypeStyle): number {
      const key = keyOf(t) + text;
      let w = widths.get(key);
      if (w === undefined) widths.set(key, (w = place(text, t).width));
      return w;
    },
    /** How far the letters stand over and under the baseline, in px. */
    metrics(t: TypeStyle): { ascent: number; descent: number } {
      const f = faceFor(t.family, t.weight);
      if (!f) return { ascent: t.size * 0.95, descent: t.size * 0.25 };
      const k = t.size / f.unitsPerEm;
      return { ascent: f.ascent * k, descent: f.descent * k };
    },
    /** The words from `x` on the baseline `y` as one path's data; null when there is no face to outline them in. */
    path(text: string, x: number, y: number, t: TypeStyle): string | null {
      const { letters } = place(text, t);
      if (!letters) return null;
      let out = '';
      for (const l of letters) {
        if (l.ch.trim() === '' || l.ch === '\u200b' || l.ch === '\ufe0f') continue;
        if (l.glyph === 0) missing.add(l.ch);
        const key = `${faces.indexOf(l.face)}|${l.glyph}|${t.size}|${t.italic}`;
        let g = glyphPaths.get(key);
        if (!g) {
          const pen = { x: 0, y: 0 };
          let d = '';
          for (const c of l.face.contours(l.glyph))
            d += contourPath(c, t.size / l.face.unitsPerEm, t.italic ? SLANT : 0, pen);
          glyphPaths.set(key, (g = { d, ...pen }));
        }
        // Each letter's outline is relative to its own origin, so it is written once and only moved.
        if (g.d) out += `M${r1(x + l.x)} ${r1(y)}${g.d}`;
      }
      return out;
    },
  };
}
