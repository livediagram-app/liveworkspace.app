// Shuffle and Remix (docs/specs/030-site/theme-studio.md "Shuffle and Remix"): a fresh theme drawn within what the
// person keeps (the palette's locked roles, and the Keep While Shuffling chips: Type, Colours, Shape), every draw
// passing the contrast check. Deterministic for a seed, so a test, an undo and a peer all see the same draw.
import { hexToOklch, contrastRatio, oklchToHex } from './colour';
import { readablePalette } from './contrast';
import { SCALE_MAX, withReadableDark } from './theme';
import { THEME_PRESETS } from './presets';
import {
  THEME_SHAPES,
  type SiteTheme,
  type ThemeMotion,
  type ThemePalette,
  type ThemeType,
} from './types';

/** What a shuffle keeps. `layout` is read by the section layer (the library's variants), not by the theme. */
export type ShuffleKeep = { type?: boolean; colours?: boolean; shape?: boolean; layout?: boolean };

export const SHUFFLE_KEEP_LABELS: readonly { id: keyof ShuffleKeep; label: string }[] = [
  { id: 'type', label: 'Type' },
  { id: 'colours', label: 'Colours' },
  { id: 'shape', label: 'Shape' },
  { id: 'layout', label: 'Layout' },
];

/** Pairings that read well together: every preset's, and more. */
export const TYPE_PAIRINGS: readonly ThemeType[] = [
  ...THEME_PRESETS.map((p) => p.theme.type),
  {
    heading: 'newsreader',
    body: 'inter',
    headingWeight: 500,
    headingTracking: -0.02,
    scale: 1.4,
    baseSize: 17,
  },
  {
    heading: 'bricolage-grotesque',
    body: 'inter',
    headingWeight: 700,
    headingTracking: -0.04,
    scale: 1.4,
    baseSize: 17,
  },
  {
    heading: 'eb-garamond',
    body: 'manrope',
    headingWeight: 500,
    headingTracking: -0.01,
    scale: 1.4,
    baseSize: 17,
  },
  {
    heading: 'plus-jakarta-sans',
    body: 'plus-jakarta-sans',
    headingWeight: 800,
    headingTracking: -0.04,
    scale: 1.32,
    baseSize: 17,
  },
  {
    heading: 'anton',
    body: 'work-sans',
    headingWeight: 400,
    headingUpper: true,
    headingTracking: 0,
    scale: 1.4,
    baseSize: 17,
  },
  {
    heading: 'libre-caslon-text',
    body: 'work-sans',
    headingWeight: 400,
    headingTracking: -0.02,
    scale: 1.4,
    baseSize: 17,
  },
  {
    heading: 'lora',
    body: 'dm-sans',
    headingWeight: 600,
    headingTracking: -0.015,
    scale: 1.33,
    baseSize: 17,
  },
  {
    heading: 'barlow-condensed',
    body: 'work-sans',
    headingWeight: 700,
    headingUpper: true,
    headingTracking: 0.005,
    scale: 1.4,
    baseSize: 17,
  },
  {
    heading: 'figtree',
    body: 'figtree',
    headingWeight: 700,
    headingTracking: -0.025,
    scale: 1.3,
    baseSize: 17,
  },
  {
    heading: 'instrument-sans',
    body: 'instrument-sans',
    headingWeight: 600,
    headingTracking: -0.03,
    scale: 1.32,
    baseSize: 17,
  },
  {
    heading: 'bitter',
    body: 'inter',
    headingWeight: 700,
    headingTracking: -0.02,
    scale: 1.32,
    baseSize: 17,
  },
  {
    heading: 'marcellus',
    body: 'figtree',
    headingWeight: 400,
    headingTracking: -0.01,
    scale: 1.36,
    baseSize: 17,
  },
];

/** A seeded generator, 0 to 1. */
export function seededRandom(seed: number): () => number {
  // The seed mixed first (a 32-bit integer hash), so seeds near each other start far apart: a bare xorshift's first
  // draws from close seeds are close too, which made neighbouring shuffles land on the same look.
  let h = seed >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
  h ^= h >>> 16;
  let s = h >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 4294967296;
  };
}

const pick = <T>(list: readonly T[], r: () => number): T => list[Math.floor(r() * list.length)]!;

const sameType = (a: ThemeType, b: ThemeType) => a.heading === b.heading && a.body === b.body;

/** A palette made around a hue: light or dark, with the accent a related or a contrasting hue. */
export function generatePalette(r: () => number, base?: Partial<ThemePalette>): ThemePalette {
  // Locked roles steer the rest: a locked background sets light or dark, a locked accent sets the hue.
  const lockedBg = base?.background ? hexToOklch(base.background) : null;
  const lockedAccent = base?.accent ? hexToOklch(base.accent) : null;
  // A locked accent too light to read on a light page (under 3:1 on near-white) makes the page dark.
  const accentNeedsDark =
    !!base?.accent &&
    contrastRatio(base.accent, '#fbfbfb') < 3 &&
    contrastRatio(base.accent, '#151515') >= 3;
  const dark = lockedBg ? lockedBg.l < 0.5 : accentNeedsDark || r() < 0.22;
  const hue = lockedAccent?.h ?? lockedBg?.h ?? r() * 360;
  const accentHue = lockedAccent
    ? lockedAccent.h
    : (hue + pick([0, 0, 25, 150, 180, 200], r)) % 360;
  const tint = 0.008 + r() * 0.02;
  const p: ThemePalette = dark
    ? {
        background: oklchToHex({ l: 0.15 + r() * 0.05, c: tint, h: hue }),
        surface: oklchToHex({ l: 0.22 + r() * 0.04, c: tint * 1.2, h: hue }),
        text: oklchToHex({ l: 0.95, c: 0.01, h: hue }),
        muted: oklchToHex({ l: 0.76, c: 0.02, h: hue }),
        accent: oklchToHex({ l: 0.74 + r() * 0.08, c: 0.12 + r() * 0.06, h: accentHue }),
        'accent-ink': '#000000',
      }
    : {
        background: oklchToHex({ l: 0.975 + r() * 0.02, c: tint, h: hue }),
        surface: oklchToHex({ l: 0.93 + r() * 0.03, c: tint * 1.6, h: hue }),
        text: oklchToHex({ l: 0.2 + r() * 0.04, c: 0.015 + r() * 0.02, h: hue }),
        muted: oklchToHex({ l: 0.45, c: 0.02, h: hue }),
        accent: oklchToHex({ l: 0.48 + r() * 0.1, c: 0.12 + r() * 0.07, h: accentHue }),
        'accent-ink': '#ffffff',
      };
  const out: ThemePalette = { ...p, ...base };
  // The ink on the accent is whichever of near-white and near-black reads better on it, unless kept.
  if (!base?.['accent-ink']) {
    const light = oklchToHex({ l: 0.985, c: 0.01, h: accentHue });
    const darkInk = oklchToHex({ l: 0.16, c: 0.02, h: accentHue });
    out['accent-ink'] =
      contrastRatio(light, out.accent) >= contrastRatio(darkInk, out.accent) ? light : darkInk;
  }
  return out;
}

/** A shuffled theme: what is not kept is drawn afresh, locked palette roles stay, and the palette passes contrast. */
export function shuffleTheme(theme: SiteTheme, keep: ShuffleKeep, seed: number): SiteTheme {
  const r = seededRandom(seed);
  const locks = theme.locks ?? [];
  let type = theme.type;
  if (!keep.type) {
    const options = TYPE_PAIRINGS.filter((t) => !sameType(t, theme.type));
    const pairing = pick(options, r);
    // The pairing's own scale nudged within a readable range, so the same faces come back in a new rhythm rather than
    // as the same fixed look (Thomas, 2026-12-20: "shuffle is meant to randomise ... not fixed all the time").
    const scale =
      Math.round(Math.min(SCALE_MAX, Math.max(1.2, pairing.scale + (r() - 0.5) * 0.16)) * 100) /
      100;
    type = { ...pairing, scale };
  }
  let palette = theme.palette;
  // The dark pair goes with the palette it was made for: kept with kept colours, a preset's with its palette, else
  // derived afresh from the new palette.
  let dark = keep.colours ? theme.dark : undefined;
  if (!keep.colours) {
    const base: Partial<ThemePalette> = {};
    for (const role of locks) base[role] = theme.palette[role];
    // Mostly a palette generated afresh around a random hue; now and then a preset's, so a shuffle rarely lands on a
    // look the Presets list already shows.
    const fromPreset = r() < 0.15 && locks.length === 0;
    const preset = fromPreset
      ? pick(
          THEME_PRESETS.filter((p) => p.theme.palette.background !== theme.palette.background),
          r,
        )
      : undefined;
    palette = preset ? { ...preset.theme.palette } : generatePalette(r, base);
    dark = preset?.theme.dark;
    palette = readablePalette(palette, locks);
  }
  let shape = theme.shape;
  let motion: ThemeMotion = theme.motion;
  if (!keep.shape) {
    shape = pick(
      THEME_SHAPES.filter((s) => s !== theme.shape),
      r,
    );
    motion = pick(['calm', 'lively', 'snappy'] as const, r);
  }
  const out: SiteTheme = { type, palette, shape, motion };
  if (theme.locks?.length) out.locks = theme.locks;
  // Dark Mode for Visitors is a choice about the site, not a look: Shuffle never changes it.
  if (theme.darkMode) out.darkMode = theme.darkMode;
  // The page transition is how the site moves between pages, not part of a look: kept, as Dark Mode is.
  if (theme.transition) out.transition = theme.transition;
  if (theme.transitionSpeed) out.transitionSpeed = theme.transitionSpeed;
  if (dark) out.dark = dark;
  return keep.colours ? out : withReadableDark(out);
}

/** Remix: `count` fresh takes on the current theme, each different from the one before, for the carousel. */
export function remixCandidates(
  theme: SiteTheme,
  keep: ShuffleKeep,
  seed: number,
  count = 6,
): SiteTheme[] {
  const out: SiteTheme[] = [];
  for (let i = 0; i < count; i++) out.push(shuffleTheme(theme, keep, seed * 31 + i * 7919 + 1));
  return out;
}
