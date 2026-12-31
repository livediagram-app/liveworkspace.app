// From a Photo (docs/specs/030-site/theme-studio.md "Palette"): a palette proposed from a picture's colours. The
// editor draws the picture small and hands its pixels here; the picture's main colours are found by k-means in OKLab,
// then given roles (the background from the lightest calm colour or the darkest for a dark picture, the accent from
// the most vivid one with real presence), and the result is passed through the contrast check, locked roles kept.
import { readablePalette } from './contrast';
import { contrastRatio, oklchToHex, rgbToOklch, type Oklch } from './colour';
import type { PaletteRole, ThemePalette } from './types';

type Lab = { L: number; a: number; b: number; n: number };

const toLab = (o: Oklch) => {
  const rad = (o.h * Math.PI) / 180;
  return { L: o.l, a: o.c * Math.cos(rad), b: o.c * Math.sin(rad) };
};
const toOklch = (l: Lab): Oklch => {
  let h = (Math.atan2(l.b, l.a) * 180) / Math.PI;
  if (h < 0) h += 360;
  return { l: l.L, c: Math.hypot(l.a, l.b), h };
};

/** The picture's main colours, most common first: k-means over its pixels (RGBA), skipping transparent ones. */
export function dominantColours(pixels: ArrayLike<number>, k = 6): Oklch[] {
  const points: { L: number; a: number; b: number }[] = [];
  const step = Math.max(1, Math.floor(pixels.length / 4 / 4000));
  for (let i = 0; i + 3 < pixels.length; i += 4 * step) {
    if (pixels[i + 3]! < 128) continue;
    points.push(toLab(rgbToOklch({ r: pixels[i]!, g: pixels[i + 1]!, b: pixels[i + 2]! })));
  }
  if (!points.length) return [];
  // Seeds spread through the points by lightness, so the clusters start apart.
  const sorted = [...points].sort((x, y) => x.L - y.L);
  let centres: Lab[] = Array.from({ length: Math.min(k, points.length) }, (_, i) => ({
    ...sorted[Math.floor(((i + 0.5) / k) * sorted.length)]!,
    n: 0,
  }));
  for (let iter = 0; iter < 12; iter++) {
    const sums = centres.map(() => ({ L: 0, a: 0, b: 0, n: 0 }));
    for (const p of points) {
      let best = 0;
      let bestD = Infinity;
      centres.forEach((c, i) => {
        const d = (p.L - c.L) ** 2 + (p.a - c.a) ** 2 + (p.b - c.b) ** 2;
        if (d < bestD) {
          bestD = d;
          best = i;
        }
      });
      const s = sums[best]!;
      s.L += p.L;
      s.a += p.a;
      s.b += p.b;
      s.n++;
    }
    centres = sums.map((s, i) =>
      s.n ? { L: s.L / s.n, a: s.a / s.n, b: s.b / s.n, n: s.n } : { ...centres[i]!, n: 0 },
    );
  }
  return centres
    .filter((c) => c.n > 0)
    .sort((x, y) => y.n - x.n)
    .map(toOklch);
}

/** A palette proposed from a picture's pixels, kept roles laid over it, passing the contrast check. Null when the
 *  picture has no opaque pixels. */
export function paletteFromPixels(
  pixels: ArrayLike<number>,
  current: ThemePalette,
  locks: readonly PaletteRole[] = [],
): ThemePalette | null {
  const colours = dominantColours(pixels);
  if (!colours.length) return null;
  const total = colours.length;
  const avgL = colours.reduce((s, c) => s + c.l, 0) / total;
  const dark = avgL < 0.42;
  // The accent: the most vivid colour that is not a sliver.
  const vivid = [...colours].sort((a, b) => b.c - a.c)[0]!;
  const calm = [...colours].sort((a, b) => a.c - b.c);
  const ground = dark
    ? [...calm].sort((a, b) => a.l - b.l)[0]!
    : [...calm].sort((a, b) => b.l - a.l)[0]!;
  const hue = ground.h;
  const background = dark
    ? oklchToHex({ l: Math.min(0.2, ground.l), c: Math.min(0.03, ground.c), h: hue })
    : oklchToHex({ l: Math.max(0.95, ground.l), c: Math.min(0.025, ground.c), h: hue });
  const surface = dark
    ? oklchToHex({ l: Math.min(0.27, ground.l + 0.07), c: Math.min(0.04, ground.c), h: hue })
    : oklchToHex({
        l: Math.max(0.9, ground.l - 0.05),
        c: Math.min(0.035, ground.c + 0.01),
        h: hue,
      });
  const text = dark
    ? oklchToHex({ l: 0.95, c: 0.01, h: hue })
    : oklchToHex({ l: 0.2, c: Math.min(0.03, vivid.c / 3), h: vivid.h });
  const muted = dark
    ? oklchToHex({ l: 0.76, c: 0.02, h: hue })
    : oklchToHex({ l: 0.45, c: 0.025, h: hue });
  const accent = oklchToHex({
    l: dark ? Math.max(0.68, vivid.l) : Math.min(0.55, Math.max(0.42, vivid.l)),
    c: Math.max(0.08, vivid.c),
    h: vivid.h,
  });
  const whiteInk = '#ffffff';
  const blackInk = oklchToHex({ l: 0.16, c: 0.02, h: vivid.h });
  const proposal: ThemePalette = {
    background,
    surface,
    text,
    muted,
    accent,
    'accent-ink':
      contrastRatio(whiteInk, accent) >= contrastRatio(blackInk, accent) ? whiteInk : blackInk,
  };
  for (const role of locks) proposal[role] = current[role];
  return readablePalette(proposal, locks);
}
