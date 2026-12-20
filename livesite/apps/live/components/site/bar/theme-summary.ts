// The Theme flyout's Fine-Tune rows, their values in words (docs/specs/004-interface-design/site-editor.md "The
// category bar"): "Inter Bold, Inter", "Indigo on Light", "Soft Corners", "Calm". Pure.
import {
  MOTION_LABELS,
  SHAPE_LABELS,
  hexToRgb,
  isDark,
  rgbToOklch,
  siteFont,
  snapWeight,
  type SiteTheme,
} from '@livesite/design/site';

const WEIGHT_WORDS: readonly [number, string][] = [
  [400, 'Regular'],
  [500, 'Medium'],
  [600, 'Semibold'],
  [700, 'Bold'],
  [800, 'Extra Bold'],
];

/** The heading face and weight, then the body face: "Fraunces Semibold, Inter". */
export function typeSummary(theme: Pick<SiteTheme, 'type'>): string {
  const t = theme.type;
  const weight = snapWeight(t.heading, t.headingWeight);
  const word = WEIGHT_WORDS.reduce((best, w) =>
    Math.abs(w[0] - weight) < Math.abs(best[0] - weight) ? w : best,
  )[1];
  return `${siteFont(t.heading).label} ${word}, ${siteFont(t.body).label}`;
}

// OKLCH hue bands, each a word's start (degrees).
const HUES: readonly [number, string][] = [
  [0, 'Pink'],
  [20, 'Red'],
  [45, 'Orange'],
  [75, 'Amber'],
  [100, 'Yellow'],
  [125, 'Green'],
  [165, 'Teal'],
  [200, 'Cyan'],
  [235, 'Blue'],
  [270, 'Indigo'],
  [295, 'Violet'],
  [330, 'Pink'],
];

/** A colour as one word: its hue's, or Grey, Black or White where it has little colour. */
export function colourWord(hex: string): string {
  const { l, c, h } = rgbToOklch(hexToRgb(hex));
  if (c < 0.04) return l < 0.3 ? 'Black' : l > 0.9 ? 'White' : 'Grey';
  let word = HUES[0]![1];
  for (const [start, name] of HUES) if (h >= start) word = name;
  return word;
}

/** The accent on its ground: "Indigo on Light". */
export function paletteSummary(theme: Pick<SiteTheme, 'palette'>): string {
  return `${colourWord(theme.palette.accent)} on ${isDark(theme.palette.background) ? 'Dark' : 'Light'}`;
}

export const shapeSummary = (theme: Pick<SiteTheme, 'shape'>): string =>
  `${SHAPE_LABELS[theme.shape]} Corners`;

export const motionSummary = (theme: Pick<SiteTheme, 'motion'>): string =>
  MOTION_LABELS[theme.motion];
