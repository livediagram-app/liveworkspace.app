// The shared theme ENGINE (catalogue, types, recolour / switch / reset / preset
// transforms) now lives in @livesites/design so the MCP (docs/specs/015-api/mcp-server.md)
// themes tabs identically to the editor. This file re-exports it and adds
// the LIVE-ONLY layer: resolution in the viewer's appearance. The ~120 `@/lib/themes`
// consumers are unchanged: every symbol they imported is still exported here.
import {
  getBuiltInTheme,
  THEMES,
  DEFAULT_BACKGROUND_COLOR,
  DEFAULT_PATTERN_COLOR,
  DEFAULT_SCHEME_ID,
  DEFAULT_SCHEME_LIGHT,
  themeColourMap,
  themeHalf,
  viewBackdropInTheme,
  type Appearance,
  type BackgroundPattern,
  type Tab,
  type ThemeDefinition,
} from '@livesites/design';
import { getResolvedAppearance } from '@livesites/ui';

// Pass through the shared engine so `@/lib/themes` stays the editor's theme API.
export {
  THEMES,
  recolourElementForTheme,
  recolourElementsForTheme,
  switchThemeElement,
  switchThemeElements,
  switchThemeBackdrop,
  resetThemeElement,
  resetThemeElementsToTheme,
  resetArrowsToTheme,
  shapeColorPresets,
  tableColorPresets,
  rederiveColorPresetForTheme,
  themePresetColors,
  themeChartPalette,
} from '@livesites/design';
export type { ThemeId, ThemeDefinition, ShapeColorPreset } from '@livesites/design';

// Resolve an id to its real ThemeDefinition, or `undefined` when the id names
// no built-in theme (a retired theme, or any other id a stored tab carries). Callers that must DISTINGUISH "unknown" from "the
// default theme" (setTheme's preserve-customs diff) branch on undefined; callers
// that always need something (getTheme) fall back to the default.
export function resolveTheme(
  id: string | undefined,
  appearance: Appearance = getResolvedAppearance(),
): ThemeDefinition | undefined {
  // Every scheme in the viewer's half (docs/specs/011-theme/light-and-dark.md): Default's hand-made halves, every
  // other built-in's native or derived half.
  const source = themeSource(id);
  return source ? themeHalf(source, appearance) : undefined;
}

/** The scheme as written (its native half, before tuning): what its light / dark halves and its colour map are built
 *  from. Undefined for an id that names nothing known. */
function themeSource(id: string | undefined): ThemeDefinition | undefined {
  if (!id) return undefined;
  if (id === DEFAULT_SCHEME_ID) return DEFAULT_SCHEME_LIGHT;
  return THEMES.find((t) => t.id === id);
}

/** Every colour the tab's scheme paints, in either half, mapped to the viewer's half (themeColourMap): what the canvas
 *  and the exports redraw a tab's elements through. Empty for a scheme nobody can resolve. */
export function themeViewMap(
  id: string | undefined,
  appearance: Appearance = getResolvedAppearance(),
): ReadonlyMap<string, string> {
  return themeColourMap(themeSource(id) ?? DEFAULT_SCHEME_LIGHT, appearance);
}

// Resolves through the catalogue, and to the default theme for an id that
// names no built-in one, so a site never breaks.
// `appearance` defaults to the CURRENT VIEWER's (the module-level appearance
// store, no React needed), so every one of the ~120 existing callers gets the
// right half of Default without passing anything. Callers rendering for
// someone else (an export, a thumbnail, a preview card pinned to one half)
// pass it explicitly.
export function getTheme(
  id: string | undefined,
  appearance: Appearance = getResolvedAppearance(),
): ThemeDefinition {
  return resolveTheme(id, appearance) ?? getBuiltInTheme(id, appearance);
}

// The backdrop a tab actually PAINTS, which is not always the backdrop it
// stores. A tab whose canvas is still its scheme's own (nobody has hand-picked a colour) follows the viewer's
// appearance instead: the scheme's light half in light chrome, its dark half in dark
// (docs/specs/011-theme/light-and-dark.md). The viewer's canvas lays the surround's pattern over it
// in resolveViewBackdrop. Nothing is written back:
// the site keeps whichever half was current when the scheme was applied,
// and every other viewer resolves it to their own.
//
// Only the two COLOURS swap. The pattern, its opacity and its scale are layout
// choices, identical in both appearances, so they pass straight through.
export type ResolvedBackdrop = {
  backgroundColor: string;
  patternColor: string;
  backgroundPattern: BackgroundPattern | undefined;
  backgroundOpacity: number | undefined;
};

export function resolveTabBackdrop(
  tab: Pick<
    Tab,
    'theme' | 'backgroundColor' | 'backgroundPattern' | 'patternColor' | 'backgroundOpacity'
  >,
  appearance: Appearance = getResolvedAppearance(),
): ResolvedBackdrop {
  const stored = {
    backgroundColor: tab.backgroundColor ?? DEFAULT_BACKGROUND_COLOR,
    patternColor: tab.patternColor ?? DEFAULT_PATTERN_COLOR,
    backgroundPattern: tab.backgroundPattern,
    backgroundOpacity: tab.backgroundOpacity,
  };
  // A canvas or pattern colour the scheme painted, in either half, follows the viewer; a picked colour stays.
  const source = themeSource(tab.theme ?? DEFAULT_SCHEME_ID);
  if (!source) return stored;
  return { ...stored, ...viewBackdropInTheme(stored, source, appearance) };
}
