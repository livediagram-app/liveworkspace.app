// Theme Studio's edits (docs/specs/030-site/theme-studio.md): an edit that clears the preset ring, a colour that drops a
// stale dark pair, Dark Mode for Visitors, a lock, and a preset laid over the locked roles. Pure, one commit each; the
// editor's Theme Studio and agents' change_site share them (docs/specs/024-agents/site-for-agents.md).
import { fixPalette } from './contrast';
import { withReadableDark } from './theme';
import { bodyFontId } from './fonts';
import type {
  DarkMode,
  PageTransition,
  PaletteRole,
  SiteTheme,
  ThemePalette,
  ThemeType,
  TransitionSpeed,
} from './types';
import type { ThemePreset } from './presets';

/** The theme with `patch` laid over it, no longer the preset it was applied from (so its tile loses its ring). */
export function editTheme(theme: SiteTheme, patch: Partial<Omit<SiteTheme, 'preset'>>): SiteTheme {
  const { preset: _preset, ...rest } = theme;
  return { ...rest, ...patch };
}

/** The theme with its type changed. A body face that is not a text face becomes the text face of its character, so
 *  no edit sets paragraphs in a display face (theme-studio.md "Readable type"). */
export function editType(
  theme: SiteTheme,
  patch: Partial<Omit<ThemeType, 'headingUpper' | 'posterHeadings'>>,
): SiteTheme {
  const type = { ...theme.type, ...patch };
  return editTheme(theme, { type: { ...type, body: bodyFontId(type.body) } });
}

/** Headings in capitals, or not. */
export function setCapitals(theme: SiteTheme, on: boolean): SiteTheme {
  const { headingUpper: _upper, ...type } = theme.type;
  return editTheme(theme, { type: on ? { ...type, headingUpper: true } : type });
}

/** Poster Headings, on or off. */
export function setPosterHeadings(theme: SiteTheme, on: boolean): SiteTheme {
  const { posterHeadings: _poster, ...type } = theme.type;
  return editTheme(theme, { type: on ? { ...type, posterHeadings: true } : type });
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

/** Page Transitions (theme-studio.md "Page Transitions"): the transition, its speed or both. A fine tune of the look,
 *  as Motion is, so the preset's ring goes; None and Standard are written as absent. */
export function setTransition(
  theme: SiteTheme,
  patch: { transition?: PageTransition; transitionSpeed?: TransitionSpeed },
): SiteTheme {
  const { transition, transitionSpeed, ...rest } = editTheme(theme, {});
  const t = patch.transition ?? transition ?? 'none';
  const speed = patch.transitionSpeed ?? transitionSpeed ?? 'standard';
  return {
    ...rest,
    ...(t !== 'none' ? { transition: t } : {}),
    ...(speed !== 'standard' ? { transitionSpeed: speed } : {}),
  };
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
  return withReadableDark(out);
}
