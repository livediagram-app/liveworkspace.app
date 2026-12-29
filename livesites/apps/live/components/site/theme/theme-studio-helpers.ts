// Theme Studio's pure parts (docs/specs/030-site/theme-studio.md): its edits (from @livesites/design/site theme-edit.ts,
// shared with agents), the scale's word, the fonts by category, a remix take's name and a picture's pixels read small.
import {
  SCALE_MAX,
  SCALE_MIN,
  BODY_FONTS,
  SITE_FONTS,
  THEME_PRESETS,
  type SiteFont,
  type SiteFontCategory,
  type SiteTheme,
} from '@livesites/design/site';

export {
  applyPreset,
  editColour,
  editTheme,
  editType,
  setCapitals,
  setDarkMode,
  toggleLock,
} from '@livesites/design/site';

/** The preset the theme is still exactly as applied from, for the ring. */
export function presetInUse(theme: SiteTheme): string | null {
  return theme.preset && THEME_PRESETS.some((p) => p.id === theme.preset) ? theme.preset : null;
}

export type ScaleWord = 'Gentle' | 'Balanced' | 'Bold' | 'Dramatic';

/** The contrast scale as a word: the slider's range in quarters. */
export function scaleWord(scale: number): ScaleWord {
  const t = (scale - SCALE_MIN) / (SCALE_MAX - SCALE_MIN);
  if (t < 0.25) return 'Gentle';
  if (t < 0.5) return 'Balanced';
  if (t < 0.75) return 'Bold';
  return 'Dramatic';
}

export const FONT_CATEGORY_LABELS: Readonly<Record<SiteFontCategory, string>> = {
  serif: 'Serif',
  sans: 'Sans',
  display: 'Display',
  mono: 'Mono',
};

/** The faces grouped for the picker, in the order Serif, Sans, Display, Mono, the empty groups left out. The Body
 *  picker offers the text faces alone (theme-studio.md "Readable type"). */
export function fontsByCategory(slot: 'heading' | 'body' = 'heading'): {
  category: SiteFontCategory;
  label: string;
  fonts: SiteFont[];
}[] {
  const faces = slot === 'body' ? BODY_FONTS : SITE_FONTS;
  return (Object.keys(FONT_CATEGORY_LABELS) as SiteFontCategory[])
    .map((category) => ({
      category,
      label: FONT_CATEGORY_LABELS[category],
      fonts: faces.filter((f) => f.category === category),
    }))
    .filter((g) => g.fonts.length > 0);
}

/** A remix take's name: its preset's label when it is one, else "Take 3". */
export function takeName(theme: SiteTheme, index: number): string {
  const preset = theme.preset ? THEME_PRESETS.find((p) => p.id === theme.preset) : undefined;
  return preset?.label ?? `Take ${index + 1}`;
}

/** "4.5:1", the way the check prints a ratio. */
export const ratioText = (ratio: number) => `${(Math.floor(ratio * 10) / 10).toFixed(1)}:1`;

/** A colour the picker handed back, as `#rrggbb`, or null when it is not one. */
export function pickedHex(id: string): string | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(id.trim());
  return m ? `#${m[1]!.toLowerCase()}` : null;
}

/** The size a picture is drawn at to read its colours: its longer side `max` px, at least 1 px each way. */
export function smallSize(
  width: number,
  height: number,
  max = 64,
): { width: number; height: number } {
  const k = Math.min(1, max / Math.max(width, height, 1));
  return { width: Math.max(1, Math.round(width * k)), height: Math.max(1, Math.round(height * k)) };
}

/** The index of the card nearest the scroller's centre, from its scroll offset and the cards' stride. */
export function cardInView(scrollLeft: number, stride: number, count: number): number {
  if (stride <= 0 || count <= 0) return 0;
  return Math.max(0, Math.min(count - 1, Math.round(scrollLeft / stride)));
}
