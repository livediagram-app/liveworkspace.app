// A brand kit's theme (livedocuments/docs/specs/011-theme/brand-kit.md "What applying changes"): a theme named by its
// four colours, `kit-<primary>-<accent>-<light>-<dark>`, so every reader of a tab (an editor, an export, the MCP, a
// collaborator who has no kit) draws it from the id alone. Its boxes are a wash of Primary on the light ground, with
// Primary lines and Dark Ground words; its dark half is derived as every theme's is (themeHalf).
import { tint } from './colour-math';
import type { ThemeDefinition } from './themes';

export type KitThemeId = `kit-${string}`;

/** The four colours a kit's theme is made from, each `#rrggbb`. */
export type KitThemeColours = { primary: string; accent: string; light: string; dark: string };

// Six lower-case hex digits, four times: fixed widths, so the match is linear.
const KIT_ID = /^kit-([0-9a-f]{6})-([0-9a-f]{6})-([0-9a-f]{6})-([0-9a-f]{6})$/;
const HEX = /^#[0-9a-fA-F]{6}$/;

// The parts a kit leaves out: white paper, slate ink, and slate lines with no colour of its own.
const KIT_LIGHT = '#ffffff';
const KIT_DARK = '#0f172a';
const KIT_PRIMARY = '#334155';
// How far toward white a box's fill and the canvas pattern sit from Primary.
const FILL_WASH = 0.88;
const PATTERN_WASH = 0.75;

/** The label a kit's theme goes by wherever a theme is named. */
export const KIT_THEME_LABEL = 'Brand Kit';

const bare = (hex: string) => hex.slice(1).toLowerCase();

/** The id of the theme the colours make. */
export function kitThemeId(colours: KitThemeColours): KitThemeId {
  return `kit-${bare(colours.primary)}-${bare(colours.accent)}-${bare(colours.light)}-${bare(colours.dark)}`;
}

/** Whether a theme id is a kit's. */
export function isKitThemeId(id: string | undefined): id is KitThemeId {
  return typeof id === 'string' && KIT_ID.test(id);
}

/** A kit theme's four colours, from its id; undefined for any other id. */
export function kitThemeColours(id: string | undefined): KitThemeColours | undefined {
  const m = typeof id === 'string' ? KIT_ID.exec(id) : null;
  if (!m) return undefined;
  return { primary: `#${m[1]}`, accent: `#${m[2]}`, light: `#${m[3]}`, dark: `#${m[4]}` };
}

/** The theme a kit id names, as written (its light half); undefined for any other id. */
export function kitTheme(id: string | undefined): ThemeDefinition | undefined {
  const c = kitThemeColours(id);
  if (!c) return undefined;
  return {
    // Its own id, which names no catalogue theme: every product's ThemeDefinition keeps its catalogue's id type, and
    // reads a kit's only by looking it up (isKitThemeId), so the id is carried through as that type.
    id: id as ThemeDefinition['id'],
    label: KIT_THEME_LABEL,
    backgroundColor: c.light,
    backgroundPattern: 'grid',
    patternColor: tint(c.primary, PATTERN_WASH),
    elementFill: tint(c.primary, FILL_WASH),
    elementStroke: c.primary,
    elementText: c.dark,
  };
}

/** A kit's colours by role, as a kit holds them, into its theme's four: Primary is the first Primary (else the first
 *  colour), Accent the first Accent (else Primary), the grounds their roles' (else white paper and slate ink). */
export function kitThemeColoursOf(
  colours: readonly { hex: string; role: string }[],
): KitThemeColours {
  const valid = colours.filter((c) => HEX.test(c.hex));
  const first = (role: string) => valid.find((c) => c.role === role)?.hex;
  const coloured = valid.filter((c) => c.role !== 'light' && c.role !== 'dark');
  const primary = first('primary') ?? coloured[0]?.hex ?? KIT_PRIMARY;
  return {
    primary: primary.toLowerCase(),
    accent: (first('accent') ?? primary).toLowerCase(),
    light: (first('light') ?? KIT_LIGHT).toLowerCase(),
    dark: (first('dark') ?? KIT_DARK).toLowerCase(),
  };
}
