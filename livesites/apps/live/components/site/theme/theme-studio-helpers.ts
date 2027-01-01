// Theme Studio's pure parts (docs/specs/030-site/theme-studio.md): its edits (from @livesites/design/site theme-edit.ts,
// shared with agents), the scale's word, the fonts by category, a remix take's name and a picture's pixels read small.
import {
  SCALE_MAX,
  SCALE_MIN,
  BODY_FONTS,
  HEADING_FONTS,
  textStyleSpec,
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
  ratioWords as ratioText,
  setCapitals,
  setDarkMode,
  setPosterHeadings,
  toggleLock,
} from '@livesites/design/site';

/** The preset the theme is still exactly as applied from, for the ring. */
export function presetInUse(theme: SiteTheme): string | null {
  return theme.preset && THEME_PRESETS.some((p) => p.id === theme.preset) ? theme.preset : null;
}

export type ScaleWord = 'Gentle' | 'Balanced' | 'Bold';

/** The heading sizes as a word: the slider's range in thirds. */
export function scaleWord(scale: number): ScaleWord {
  const t = (scale - SCALE_MIN) / (SCALE_MAX - SCALE_MIN);
  if (t < 1 / 3) return 'Gentle';
  if (t < 2 / 3) return 'Balanced';
  return 'Bold';
}

/** What a theme's biggest heading comes to, in words. */
export function biggestHeading(theme: SiteTheme): string {
  const s = textStyleSpec(theme, 'display');
  return `Biggest heading: ${Math.round(s.desktop)} px on a desktop, ${Math.round(s.phone)} px on a phone.`;
}

export const FONT_CATEGORY_LABELS: Readonly<Record<SiteFontCategory, string>> = {
  serif: 'Serif',
  sans: 'Sans',
  condensed: 'Condensed',
  display: 'Rounded and Display',
  mono: 'Mono',
};

type FontGroup = { category: SiteFontCategory; label: string; fonts: SiteFont[] };

/** The faces on offer grouped for the picker, in the order above, the empty groups left out. The Body picker offers
 *  the text faces alone (theme-studio.md "Readable type"). */
export function fontsByCategory(slot: 'heading' | 'body' = 'heading'): FontGroup[] {
  const faces = slot === 'body' ? BODY_FONTS : HEADING_FONTS;
  return (Object.keys(FONT_CATEGORY_LABELS) as SiteFontCategory[])
    .map((category) => ({
      category,
      label: FONT_CATEGORY_LABELS[category],
      fonts: faces.filter((f) => f.category === category),
    }))
    .filter((g) => g.fonts.length > 0);
}

/** The groups in the picker's columns: Serif, Sans, then the smaller kinds together. */
export function fontColumns(slot: 'heading' | 'body'): FontGroup[][] {
  const groups = fontsByCategory(slot);
  return [groups.slice(0, 1), groups.slice(1, 2), groups.slice(2)].filter((c) => c.length);
}

/** A remix take's name: its preset's label when it is one, else "Take 3". */
export function takeName(theme: SiteTheme, index: number): string {
  const preset = theme.preset ? THEME_PRESETS.find((p) => p.id === theme.preset) : undefined;
  return preset?.label ?? `Take ${index + 1}`;
}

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
