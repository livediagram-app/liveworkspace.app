// A theme's colour chip (docs/specs/030-knowledgebase/welcome-wizard.md "Step 1, Theme"): the theme read at a glance
// by its colours, never a picture of a page. A theme of one hue is its tint and its accent, split on the diagonal; a
// theme of many colours is a wheel of its six hues. Pure, built from the catalogue (the light half's element colours),
// so the chip reads the same to a light viewer and a dark one.
import { THEMES } from '@/lib/themes';
import { LISTED_THEMES } from './knowledge-looks';

export type ThemeSwatch =
  { kind: 'split'; tint: string; accent: string } | { kind: 'wheel'; hues: readonly string[] };

// Lime, the product's own theme, paints no element colour (Default). Its chip is the product lime: Olive writes in the
// same #4d7c0f as Lime's writing accent, so the chip uses brand-100 and brand-500 to tell the two apart.
const LIME: ThemeSwatch = { kind: 'split', tint: '#ecfccb', accent: '#84cc16' };
// A theme the catalogue does not know (a retired id): a quiet slate chip.
const UNKNOWN: ThemeSwatch = { kind: 'split', tint: '#f1f5f9', accent: '#64748b' };
// How many hues a wheel shows.
const WHEEL = 6;

/** The chip for a theme id. */
export function themeSwatch(id: string): ThemeSwatch {
  if (id === 'brand') return LIME;
  const theme = THEMES.find((t) => t.id === id);
  if (!theme) return UNKNOWN;
  if (theme.palette && theme.palette.length >= 2) {
    return { kind: 'wheel', hues: theme.palette.slice(0, WHEEL).map((p) => p.stroke) };
  }
  if (!theme.elementFill || !theme.elementStroke) return UNKNOWN;
  return { kind: 'split', tint: theme.elementFill, accent: theme.elementStroke };
}

/** The CSS background that draws a chip: a 135deg hard split, or a conic wheel of equal slices. */
export function swatchBackground(swatch: ThemeSwatch): string {
  if (swatch.kind === 'split') {
    return `linear-gradient(135deg, ${swatch.tint} 0 50%, ${swatch.accent} 50% 100%)`;
  }
  const slice = 360 / swatch.hues.length;
  const stops = swatch.hues.map((hue, i) => `${hue} ${i * slice}deg ${(i + 1) * slice}deg`);
  return `conic-gradient(${stops.join(', ')})`;
}

/** Every listed theme's chip background, built once: a picker re-renders its checked state, never these. */
export const THEME_SWATCH_BACKGROUND: ReadonlyMap<string, string> = new Map(
  LISTED_THEMES.map((id) => [id, swatchBackground(themeSwatch(id))]),
);
