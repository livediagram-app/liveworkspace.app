// Theme tokens (docs/specs/030-site/site-model.md "The Theme"): the text styles a theme's type derives, the radii its
// shape gives, its motion's timings, and the CSS custom properties every page's CSS reads them through, so a theme
// change restyles a page by changing its root's variables alone.
import {
  contrastRatio,
  hexToOklch,
  isDark,
  luminance,
  mix,
  oklchToHex,
  type Oklch,
} from './colour';
import { fixPalette, nearestPassing, readablePalette } from './contrast';
import { bodyFontId, siteFont, snapWeight } from './fonts';
import type {
  ColourRef,
  PaletteRole,
  SiteTheme,
  TextStyleId,
  ThemeMotion,
  ThemePalette,
  ThemeShape,
} from './types';
import { BREAKPOINT_WIDTHS } from './types';

export const SCALE_MIN = 1.125;
export const SCALE_MAX = 1.75;
/** Body text is never under 16px (theme-studio.md "Readable type"). */
export const BASE_SIZE_MIN = 16;
export const BASE_SIZE_MAX = 20;

/** How each text style is built: its step up the scale, the share of its Desktop size it keeps at Phone, its line
 *  height, and whether it is set in the heading face. */
const STYLE_RULES: Readonly<
  Record<TextStyleId, { step: number; phone: number; line: number; heading: boolean }>
> = {
  display: { step: 5, phone: 0.52, line: 1.0, heading: true },
  h1: { step: 4, phone: 0.6, line: 1.05, heading: true },
  h2: { step: 3, phone: 0.7, line: 1.1, heading: true },
  h3: { step: 2, phone: 0.85, line: 1.2, heading: true },
  lead: { step: 1, phone: 0.92, line: 1.5, heading: false },
  body: { step: 0, phone: 1, line: 1.6, heading: false },
  small: { step: -0.6, phone: 1, line: 1.55, heading: false },
  eyebrow: { step: -0.8, phone: 1, line: 1.3, heading: false },
};

/** The largest a text style is drawn, whatever the scale. */
const MAX_SIZE = 132;

/** Readable type (theme-studio.md "Readable type"): the least a small style is drawn, so a steep scale never shrinks
 *  card text, captions or labels below easy reading, and the most a heading is drawn, so a steep scale never sets a
 *  card's title like a headline or breaks a phone's heading a letter or two to the line. */
export const READABLE_TYPE = {
  /** Body text: at least this size, line height and weight. */
  bodyMin: 16,
  bodyLine: [1.5, 1.7] as const,
  bodyWeight: 400,
  /** Small text (card text, captions, meta) and the capitals of an eyebrow. */
  smallMin: 15,
  eyebrowMin: 13,
  /** A Heading 3 (a card's title) at Desktop, in base sizes. */
  h3MaxRatio: 1.9,
  /** Each heading's largest at Phone, px. */
  phoneMax: { display: 56, h1: 48, h2: 38, h3: 28 } as Partial<Record<TextStyleId, number>>,
  /** Each heading's largest at Tablet, px: a Split layout gives a heading half of a tablet's width, where a desktop's
   *  headline would break a word or two to the line. */
  tabletMax: { display: 72, h1: 58, h2: 46, h3: 32 } as Partial<Record<TextStyleId, number>>,
} as const;

export type TextStyleSpec = {
  id: TextStyleId;
  /** Size at Desktop, at Tablet and at Phone, px; between them it scales with the page's width (fluidSize). */
  desktop: number;
  tablet: number;
  phone: number;
  lineHeight: number;
  heading: boolean;
  weight: number;
  /** Letter spacing in em. */
  tracking: number;
  upper: boolean;
};

const round1 = (n: number) => Math.round(n * 10) / 10;

/** The size big headings in Capitals are set at, of the scale's: capitals run wider than lower case, and at full size
 *  in a half-width column a headline broke a word to a line (theme-studio.md "Headings in Capitals keep their lines"). */
export const UPPER_SIZE = 0.85;

export function textStyleSpec(theme: SiteTheme, id: TextStyleId): TextStyleSpec {
  const rule = STYLE_RULES[id];
  const { type } = theme;
  const base = Math.max(BASE_SIZE_MIN, type.baseSize);
  const body = bodyFontId(type.body);
  const floor =
    id === 'small' ? READABLE_TYPE.smallMin : id === 'eyebrow' ? READABLE_TYPE.eyebrowMin : 0;
  const ceiling = id === 'h3' ? base * READABLE_TYPE.h3MaxRatio : MAX_SIZE;
  const capitals = rule.heading && !!type.headingUpper && rule.step >= 3 ? UPPER_SIZE : 1;
  const desktop = Math.max(floor, Math.min(ceiling, base * type.scale ** rule.step * capitals));
  const phone = Math.min(
    READABLE_TYPE.phoneMax[id] ?? Infinity,
    Math.max(Math.min(desktop, base * 0.85), desktop * rule.phone),
  );
  const phoneSize = round1(Math.min(desktop, phone));
  const desktopSize = round1(desktop);
  // Tablet: where the straight line from Phone to Desktop meets Tablet's width, held to the heading's Tablet cap.
  const { phone: narrow, tablet: mid, desktop: wide } = BREAKPOINT_WIDTHS;
  const between = phoneSize + ((desktopSize - phoneSize) * (mid - narrow)) / (wide - narrow);
  const tablet = Math.max(phoneSize, Math.min(READABLE_TYPE.tabletMax[id] ?? Infinity, between));
  const eyebrow = id === 'eyebrow';
  const upper = eyebrow || (rule.heading && !!type.headingUpper);
  // Big type tightens further than small headings; capitals at a small heading's size never close up.
  const headingTracking = type.headingTracking * (rule.step >= 3 ? 1 : 0.5);
  return {
    id,
    desktop: desktopSize,
    tablet: round1(tablet),
    phone: phoneSize,
    lineHeight: rule.line,
    heading: rule.heading,
    weight: rule.heading
      ? snapWeight(type.heading, type.headingWeight)
      : eyebrow
        ? snapWeight(body, 600)
        : snapWeight(body, 400),
    tracking: rule.heading
      ? upper && rule.step < 3
        ? Math.max(0.01, headingTracking)
        : headingTracking
      : eyebrow
        ? 0.12
        : 0,
    upper,
  };
}

export const TEXT_STYLE_LABELS: Readonly<Record<TextStyleId, string>> = {
  display: 'Display',
  h1: 'Heading 1',
  h2: 'Heading 2',
  h3: 'Heading 3',
  lead: 'Lead',
  body: 'Body',
  small: 'Small',
  eyebrow: 'Eyebrow',
};

/** The straight line through (`x0`, `y0`) and (`x1`, `y1`) as a CSS length against the page root's width. */
function lineCss(x0: number, y0: number, x1: number, y1: number): string {
  const slope = (y1 - y0) / (x1 - x0);
  const intercept = y0 - slope * x0;
  return `${round1(intercept)}px + ${(slope * 100).toFixed(3)}cqi`;
}

/** A CSS size that is `phone` px at Phone's width, `tablet` px at Tablet's and `desktop` px at Desktop's, in a straight
 *  line between each pair, read against the page root's width (container query units). With no `tablet`, or one on
 *  the line from Phone to Desktop, it is that one line; otherwise one expression of the two lines that never jumps. */
export function fluidSize(phone: number, desktop: number, tablet?: number): string {
  if (Math.abs(desktop - phone) < 0.25) return `${desktop}px`;
  const { phone: narrow, tablet: mid, desktop: wide } = BREAKPOINT_WIDTHS;
  const straight = lineCss(narrow, phone, wide, desktop);
  const onLine = phone + ((desktop - phone) * (mid - narrow)) / (wide - narrow);
  if (tablet === undefined || Math.abs(tablet - onLine) < 0.25)
    return `clamp(${phone}px, ${straight}, ${desktop}px)`;
  const low = lineCss(narrow, phone, mid, tablet);
  const high = lineCss(mid, tablet, wide, desktop);
  // Under the line the curve bends upwards and the larger line is it; over the line it bends down and the smaller is.
  return `clamp(${phone}px, ${tablet < onLine ? 'max' : 'min'}(${low}, ${high}), ${desktop}px)`;
}

/** Radii a shape gives: for cards and pictures, and for buttons. */
export const SHAPE_RADII: Readonly<
  Record<ThemeShape, { box: number; small: number; button: number }>
> = {
  square: { box: 0, small: 0, button: 0 },
  soft: { box: 14, small: 8, button: 10 },
  round: { box: 28, small: 14, button: 999 },
};

export const SHAPE_LABELS: Readonly<Record<ThemeShape, string>> = {
  square: 'Square',
  soft: 'Soft',
  round: 'Round',
};

/** A motion's reveal and hover: duration in ms, the reveal's rise in px, and its easing. */
export const MOTION_SPECS: Readonly<
  Record<ThemeMotion, { duration: number; rise: number; easing: string; hover: number }>
> = {
  none: { duration: 0, rise: 0, easing: 'linear', hover: 0 },
  calm: { duration: 700, rise: 14, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', hover: 200 },
  lively: { duration: 620, rise: 28, easing: 'cubic-bezier(0.34, 1.4, 0.64, 1)', hover: 160 },
  snappy: { duration: 240, rise: 10, easing: 'cubic-bezier(0.2, 0, 0, 1)', hover: 90 },
};

export const MOTION_LABELS: Readonly<Record<ThemeMotion, string>> = {
  none: 'None',
  calm: 'Calm',
  lively: 'Lively',
  snappy: 'Snappy',
};

export const PALETTE_ROLE_LABELS: Readonly<Record<PaletteRole, string>> = {
  background: 'Background',
  surface: 'Surface',
  text: 'Text',
  muted: 'Muted',
  accent: 'Accent',
  'accent-ink': 'Accent Ink',
};

/** The CSS variable a palette role is read through. */
export const roleVar = (role: PaletteRole) => `var(--ls-${role})`;

/** A colour reference as CSS: a role's variable, or the raw colour. */
export function colourCss(ref: ColourRef | undefined): string | undefined {
  if (!ref) return undefined;
  return 'token' in ref ? roleVar(ref.token) : ref.hex;
}

/** The lightest a palette's dark colour may be and still read 4.5:1 on every tint that takes it (render-backdrop.ts). */
const DARK_INK_MAX_LUMINANCE = 0.02;

/** What a light custom overlay's content reads. The tint is the same light colour in every scheme, so a light palette
 *  gives its own colours and a dark one, whose words are light, the darker of its text and background (near black
 *  where neither is dark enough), with its buttons filled in that ink. */
function lightTintVariables(p: ThemePalette): Record<string, string> {
  let roles = {
    text: p.text,
    muted: p.muted,
    accent: p.accent,
    'accent-ink': p['accent-ink'],
    border: mix(p.background, p.text, 0.16),
    surface: p.surface,
  };
  if (isDark(p.background)) {
    const textIsDarker = luminance(p.text) < luminance(p.background);
    const [darker, lighter] = textIsDarker ? [p.text, p.background] : [p.background, p.text];
    const ink = luminance(darker) <= DARK_INK_MAX_LUMINANCE ? darker : '#111111';
    roles = {
      text: ink,
      muted: mix(lighter, ink, 0.82),
      accent: ink,
      'accent-ink': lighter,
      border: mix(lighter, ink, 0.3),
      surface: mix(lighter, ink, 0.08),
    };
  }
  return Object.fromEntries(Object.entries(roles).map(([k, v]) => [`--ls-tint-light-${k}`, v]));
}

/** A palette as the CSS custom properties a page reads its colours through, the rule colour included. */
export function paletteVariables(p: ThemePalette): Record<string, string> {
  return {
    '--ls-background': p.background,
    '--ls-surface': p.surface,
    '--ls-text': p.text,
    '--ls-muted': p.muted,
    '--ls-accent': p.accent,
    '--ls-accent-ink': p['accent-ink'],
    '--ls-border': mix(p.background, p.text, 0.16),
    // An Accent overlay's tint and the ink on it (render-backdrop.ts). Set here only: the accent and its ink swap on
    // that overlay's content, and two properties of one element that name each other are both dropped.
    '--ls-tint-accent': p.accent,
    '--ls-tint-ink': p['accent-ink'],
    ...lightTintVariables(p),
    ...bandAccent(p),
  };
}

/** The accent a band draws in, on its `ground`, in its own `words` colour: for buttons, icons and headings the accent
 *  where it stands out (3:1, as large text and controls need), else the band's words, so a primary button never melts
 *  into its band; for small accent words (`at`: an eyebrow, a link) the accent only where it reads (4.5:1). */
export function accentOnBand(p: ThemePalette, ground: string, words: string) {
  const ratio = contrastRatio(p.accent, ground);
  return {
    accent: ratio >= 3 ? p.accent : words,
    ink: ratio >= 3 ? p['accent-ink'] : ground,
    at: ratio >= 4.5 ? p.accent : words,
  };
}

const bandVariables = (b: ReturnType<typeof accentOnBand>): Record<string, string> => ({
  '--ls-band-accent': b.accent,
  '--ls-band-accent-ink': b.ink,
  '--ls-band-at': b.at,
});

/** The accent a band in the text colour (a dark hero on a light page) draws its buttons, links and eyebrows in. */
export const bandAccent = (p: ThemePalette): Record<string, string> =>
  bandVariables(accentOnBand(p, p.text, p.background));

/** What a band in the text colour reads where the dark palette `d` is drawn on a light theme (bandDarkCss): the
 *  palette's surface as its ground and text as its words, with the accent that shows there. */
export const bandDarkVariables = (d: ThemePalette): Record<string, string> => ({
  '--ls-text': d.surface,
  '--ls-background': d.text,
  ...bandVariables(accentOnBand(d, d.surface, d.text)),
});

/** The theme as CSS custom properties, for the page root's style. */
export function themeVariables(theme: SiteTheme): Record<string, string> {
  const r = SHAPE_RADII[theme.shape];
  const m = MOTION_SPECS[theme.motion];
  return {
    ...paletteVariables(theme.palette),
    '--ls-heading-font': siteFont(theme.type.heading).stack,
    '--ls-body-font': siteFont(bodyFontId(theme.type.body)).stack,
    '--ls-r': `${r.box}px`,
    '--ls-r-sm': `${r.small}px`,
    '--ls-r-btn': `${r.button}px`,
    '--ls-motion': `${m.duration}ms`,
    '--ls-hover': `${m.hover}ms`,
    '--ls-rise': `${m.rise}px`,
    '--ls-ease': m.easing,
  };
}

/** The faces a theme uses, for loading. */
export function themeFonts(theme: SiteTheme): string[] {
  return [...new Set([theme.type.heading, bodyFontId(theme.type.body)])];
}

// --- Dark Mode for Visitors --------------------------------------------------------------------------------------

const hueOf = (o: Oklch) => (Number.isFinite(o.h) ? o.h : 0);
/** A colour at lightness `l` with `from`'s hue and at most `chroma` of its colourfulness. */
const tone = (from: string, l: number, chroma: number) => {
  const o = hexToOklch(from);
  return oklchToHex({ l, c: Math.min(o.c, chroma), h: hueOf(o) });
};

/** A dark palette made from a light one (docs/specs/030-site/theme-studio.md "Dark Mode for Visitors"): the page and
 *  surfaces go deep in the background's own hue, the text near white, the muted text a soft grey of the text's hue,
 *  and the accent keeps its hue and colourfulness, lifted until it reads on the dark page. Then every pair is held to
 *  the contrast check (fixPalette). A palette already dark is its own dark palette. */
export function deriveDarkPalette(light: ThemePalette): ThemePalette {
  if (isDark(light.background)) return light;
  const background = tone(light.background, 0.19, 0.02);
  const surface = tone(light.background, 0.24, 0.025);
  const text = tone(light.background, 0.95, 0.012);
  const muted = tone(light.text, 0.78, 0.03);
  // The accent reads as a mark on both page colours; lifted in lightness only, so it stays the brand's colour.
  const onPage = nearestPassing(light.accent, surface, 3, [1]) ?? light.accent;
  const accent = contrastRatio(onPage, background) >= 3 ? onPage : light.accent;
  // Button text: the light theme's own when it still reads on the accent, else the dark page, else white or black.
  const ink =
    [light['accent-ink'], background, '#ffffff', '#000000'].find(
      (c) => contrastRatio(c, accent) >= 4.5,
    ) ?? light['accent-ink'];
  return fixPalette({ background, surface, text, muted, accent, 'accent-ink': ink });
}

/** The palette a theme draws in the dark: its own dark pair when it has one, else one made from its light palette. */
export function darkPalette(theme: Pick<SiteTheme, 'palette' | 'dark'>): ThemePalette {
  return theme.dark ?? deriveDarkPalette(theme.palette);
}

/** The theme with a dark pair of its own where the one derived for it would leave accent words hard to read: the same
 *  palette, its accent a step lighter. For a look being made (Shuffle, From a Photo, a preset over locked colours);
 *  a saved site's derived palette is never moved under it, the contrast check offers this instead. */
export function withReadableDark(theme: SiteTheme): SiteTheme {
  if (theme.dark || isDark(theme.palette.background)) return theme;
  const derived = deriveDarkPalette(theme.palette);
  const dark = readablePalette(derived);
  return dark.accent === derived.accent ? theme : { ...theme, dark };
}
