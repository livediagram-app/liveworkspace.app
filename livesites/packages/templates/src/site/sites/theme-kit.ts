// A site template's own theme (docs/specs/030-site/site-templates.md "Themes"): a whole theme made the way the presets
// are (docs/specs/030-site/theme-studio.md "Presets"), so no two templates look alike. Each names its type, a light
// palette and its own dark pair, a shape and a motion; sites.test.ts holds both palettes to the contrast check.
import type {
  SiteTheme,
  ThemeMotion,
  ThemePalette,
  ThemeShape,
  ThemeType,
} from '@livesites/design/site';

/** Type for a template's theme: the heading and body faces (SITE_FONTS ids), the heading weight and the scale, then
 *  anything else (tracking, capitals, body size). */
export const themeType = (
  heading: string,
  body: string,
  headingWeight: number,
  scale: number,
  extra: Partial<ThemeType> = {},
): ThemeType => ({
  heading,
  body,
  headingWeight,
  headingTracking: -0.02,
  scale,
  baseSize: 17,
  ...extra,
});

/** A template's whole theme. It names no preset, so Theme Studio rings none as in use (a preset ringed is one the
 *  theme is still exactly as applied from). */
export function templateTheme(t: {
  type: ThemeType;
  palette: ThemePalette;
  dark: ThemePalette;
  shape: ThemeShape;
  motion: ThemeMotion;
}): SiteTheme {
  return {
    type: t.type,
    palette: t.palette,
    dark: t.dark,
    shape: t.shape,
    motion: t.motion,
  };
}
