// Theme Studio's pure parts (docs/specs/030-site/theme-studio.md): an edit that clears the preset ring, a preset laid
// over the locked roles, the scale's word, the fonts by category, a remix take's name and a picture's pixels read small.
import {
  fixPalette,
  SCALE_MAX,
  SCALE_MIN,
  SITE_FONTS,
  THEME_PRESETS,
  type PaletteRole,
  type SiteFont,
  type SiteFontCategory,
  type DarkMode,
  type SiteTheme,
  type ThemePalette,
  type ThemePreset,
  type ThemeType,
} from '@livesite/design/site';

/** The theme with `patch` laid over it, no longer the preset it was applied from (so its tile loses its ring). */
export function editTheme(theme: SiteTheme, patch: Partial<Omit<SiteTheme, 'preset'>>): SiteTheme {
  const { preset: _preset, ...rest } = theme;
  return { ...rest, ...patch };
}

/** The theme with its type changed. */
export function editType(
  theme: SiteTheme,
  patch: Partial<Omit<ThemeType, 'headingUpper'>>,
): SiteTheme {
  return editTheme(theme, { type: { ...theme.type, ...patch } });
}

/** Headings in capitals, or not. */
export function setCapitals(theme: SiteTheme, on: boolean): SiteTheme {
  const { headingUpper: _upper, ...type } = theme.type;
  return editTheme(theme, { type: on ? { ...type, headingUpper: true } : type });
}

/** The theme with one palette role's colour changed. */
export function editColour(theme: SiteTheme, role: PaletteRole, hex: string): SiteTheme {
  // A dark pair made for the old palette no longer matches it: the dark palette is derived from the new one.
  const { dark: _dark, ...rest } = editTheme(theme, {
    palette: { ...theme.palette, [role]: hex.toLowerCase() },
  });
  return rest;
}

/** Dark Mode for Visitors: off, with the visitor's system, or always. Not a look, so the preset's ring stays. */
export function setDarkMode(theme: SiteTheme, mode: DarkMode): SiteTheme {
  const { darkMode: _mode, ...rest } = theme;
  return mode === 'off' ? rest : { ...rest, darkMode: mode };
}

/** The theme with a role locked or unlocked. Locks are a Shuffle setting, not a look: the preset ring stays. */
export function toggleLock(theme: SiteTheme, role: PaletteRole): SiteTheme {
  const locks = theme.locks ?? [];
  const next = locks.includes(role) ? locks.filter((r) => r !== role) : [...locks, role];
  const out: SiteTheme = { ...theme, locks: next };
  if (!next.length) delete out.locks;
  return out;
}

/** A preset applied over the current theme: its type, palette, shape and motion, the locked roles kept. */
export function applyPreset(current: SiteTheme, preset: ThemePreset): SiteTheme {
  const locks = current.locks ?? [];
  let palette: ThemePalette = { ...preset.theme.palette };
  if (locks.length) {
    for (const role of locks) palette[role] = current.palette[role];
    palette = fixPalette(palette, locks);
  }
  const out: SiteTheme = { ...preset.theme, preset: preset.id, palette };
  if (locks.length) out.locks = [...locks];
  else delete out.locks;
  // A locked colour changes the palette the preset's dark pair was made for: derive one instead.
  if (locks.length) delete out.dark;
  // Dark Mode for Visitors is the site's choice, kept whatever look it wears.
  if (current.darkMode) out.darkMode = current.darkMode;
  else delete out.darkMode;
  return out;
}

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

/** The faces grouped for the picker, in the order Serif, Sans, Display, Mono. */
export function fontsByCategory(): {
  category: SiteFontCategory;
  label: string;
  fonts: SiteFont[];
}[] {
  return (Object.keys(FONT_CATEGORY_LABELS) as SiteFontCategory[]).map((category) => ({
    category,
    label: FONT_CATEGORY_LABELS[category],
    fonts: SITE_FONTS.filter((f) => f.category === category),
  }));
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
