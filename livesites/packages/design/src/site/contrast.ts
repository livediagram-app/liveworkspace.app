// The contrast check (docs/specs/030-site/site-model.md "The Theme"): the colour pairs a site draws, each against WCAG
// 2.2 AA, and the nearest passing colour for a pair that fails, moved in lightness only and never a locked one.
import { contrastRatio, hexToOklch, oklchToHex } from './colour';
import type { PaletteRole, ThemePalette } from './types';

export type ContrastPair = {
  fg: PaletteRole;
  bg: PaletteRole;
  /** The ratio it must reach: 4.5 for text, 3 for the accent as a mark on the page. */
  min: number;
  /** What the pair is, for the check's list ("Body text on the background"). */
  label: string;
};

export const CONTRAST_PAIRS: readonly ContrastPair[] = [
  { fg: 'text', bg: 'background', min: 4.5, label: 'Text on the Background' },
  { fg: 'text', bg: 'surface', min: 4.5, label: 'Text on Surfaces' },
  { fg: 'muted', bg: 'background', min: 4.5, label: 'Muted Text on the Background' },
  { fg: 'muted', bg: 'surface', min: 4.5, label: 'Muted Text on Surfaces' },
  { fg: 'accent-ink', bg: 'accent', min: 4.5, label: 'Button Text on the Accent' },
  { fg: 'accent', bg: 'background', min: 3, label: 'The Accent on the Background' },
];

export type ContrastResult = ContrastPair & { ratio: number; pass: boolean };

export function checkPalette(palette: ThemePalette): ContrastResult[] {
  return CONTRAST_PAIRS.map((p) => {
    const ratio = contrastRatio(palette[p.fg], palette[p.bg]);
    return { ...p, ratio, pass: ratio >= p.min };
  });
}

export const palettePasses = (palette: ThemePalette) => checkPalette(palette).every((r) => r.pass);

/** The colour nearest `hex` in lightness (OKLCH) whose contrast with `against` reaches `min`, or null when no
 *  lightness does (against a mid tone even black and white can fall short of a high ratio). */
export function nearestPassing(
  hex: string,
  against: string,
  min: number,
  dirs: readonly (-1 | 1)[] = [-1, 1],
): string | null {
  if (contrastRatio(hex, against) >= min) return hex;
  const o = hexToOklch(hex);
  let best: { hex: string; delta: number } | null = null;
  for (const dir of dirs) {
    const end = dir < 0 ? 0 : 1;
    const endHex = oklchToHex({ ...o, l: end });
    if (contrastRatio(endHex, against) < min) continue;
    // Binary search between where it is (failing) and the end (passing) for the smallest move that passes.
    let lo = o.l;
    let hi = end;
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) / 2;
      if (contrastRatio(oklchToHex({ ...o, l: mid }), against) >= min) hi = mid;
      else lo = mid;
    }
    let candidate = oklchToHex({ ...o, l: hi });
    // Rounding to whole sRGB steps can land a hair short: step on until it passes.
    for (let i = 0; i < 20 && contrastRatio(candidate, against) < min; i++) {
      candidate = oklchToHex({ ...o, l: hi + dir * 0.005 * (i + 1) });
    }
    if (contrastRatio(candidate, against) < min) continue;
    const delta = Math.abs(hi - o.l);
    if (!best || delta < best.delta) best = { hex: candidate, delta };
  }
  return best?.hex ?? null;
}

// A page colour (the background or the surface) never lands on a mid-tone: a page pushed grey to pass against a
// locked mid-tone fails its own text. It moves to the nearest passing colour that is still light or dark, else
// stays, and the failing pair is left to be seen.
const PAGE_ROLES: ReadonlySet<PaletteRole> = new Set(['background', 'surface']);
const isMidTone = (hex: string) => {
  const l = hexToOklch(hex).l;
  return l > 0.32 && l < 0.86;
};
function pagePassing(hex: string, against: string, min: number): string | null {
  const candidates = ([-1, 1] as const)
    .map((d) => nearestPassing(hex, against, min, [d]))
    .filter((c): c is string => c !== null && !isMidTone(c));
  const l = hexToOklch(hex).l;
  candidates.sort((a, b) => Math.abs(hexToOklch(a).l - l) - Math.abs(hexToOklch(b).l - l));
  return candidates[0] ?? null;
}

/** The palette with one failing pair fixed: its foreground moved (its background when the foreground is locked).
 *  Unchanged when it passes, or when both are locked or no lightness passes. */
export function fixContrast(
  palette: ThemePalette,
  pair: Pick<ContrastPair, 'fg' | 'bg' | 'min'>,
  locks: readonly PaletteRole[] = [],
): ThemePalette {
  if (contrastRatio(palette[pair.fg], palette[pair.bg]) >= pair.min) return palette;
  const order: ('fg' | 'bg')[] = locks.includes(pair.fg) ? ['bg'] : ['fg', 'bg'];
  for (const side of order) {
    const role = pair[side];
    if (locks.includes(role)) continue;
    const other = palette[side === 'fg' ? pair.bg : pair.fg];
    const fixed = PAGE_ROLES.has(role)
      ? pagePassing(palette[role], other, pair.min)
      : nearestPassing(palette[role], other, pair.min);
    if (fixed) return { ...palette, [role]: fixed };
  }
  return palette;
}

/** Every failing pair fixed in turn (twice over, since moving one colour can touch another pair). */
export function fixPalette(
  palette: ThemePalette,
  locks: readonly PaletteRole[] = [],
): ThemePalette {
  let out = palette;
  for (let round = 0; round < 3; round++) {
    for (const pair of CONTRAST_PAIRS) out = fixContrast(out, pair, locks);
    if (palettePasses(out)) break;
  }
  return out;
}

/** A palette made for a site (Shuffle, From a Photo, a dark pair), fixed, with an accent that also reads as small
 *  words (an eyebrow, a link: 4.5:1) on the page and its surfaces, since most layouts set an eyebrow in it. The accent
 *  stays as it is where it is locked, or where no lightness of it reads with every other pair kept. */
export function readablePalette(
  palette: ThemePalette,
  locks: readonly PaletteRole[] = [],
): ThemePalette {
  const fixed = fixPalette(palette, locks);
  if (locks.includes('accent')) return fixed;
  // On one of the two first: it then reads on the other too, both being light or both dark.
  let accent: string | null = fixed.accent;
  for (const ground of ['background', 'surface', 'background'] as const)
    accent = accent && nearestPassing(accent, fixed[ground], 4.5);
  if (!accent || accent === fixed.accent) return fixed;
  if (contrastRatio(accent, fixed.background) < 4.5 || contrastRatio(accent, fixed.surface) < 4.5)
    return fixed;
  const out = fixPalette({ ...fixed, accent }, [...locks, 'accent']);
  return palettePasses(out) ? out : fixed;
}
