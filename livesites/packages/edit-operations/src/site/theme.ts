// A `theme` change (docs/specs/024-agents/site-for-agents.md "Theme"): Theme Studio's controls in its order, a preset
// first, through the editor's own theme edits (@livesites/design/site theme-edit.ts). Every value is checked against
// its list and refused naming it.
import {
  BASE_SIZE_MAX,
  BASE_SIZE_MIN,
  DARK_MODES,
  PAGE_TRANSITIONS,
  PALETTE_ROLES,
  SCALE_MAX,
  SCALE_MIN,
  SITE_FONTS,
  THEME_MOTIONS,
  THEME_PRESETS,
  THEME_SHAPES,
  TRANSITION_SPEEDS,
  applyPreset,
  contrastLines,
  editColour,
  editTheme,
  BODY_FONTS,
  HEADING_FONTS,
  editType,
  fixSiteContrast,
  normaliseHex,
  setCapitals,
  setDarkMode,
  setPosterHeadings,
  setTransition,
  siteFont,
  textStyleSpec,
  type DarkMode,
  type PageTransition,
  type PaletteRole,
  type Site,
  type SiteTheme,
  type ThemeMotion,
  type ThemeShape,
  type TransitionSpeed,
} from '@livesites/design/site';
import type { SiteChange } from '@livesites/api-schema';
import { kindLabel } from '@livesites/templates/site';
import { SiteRefused } from './refused';

type ThemeChange = Extract<SiteChange, { op: 'theme' }>;

const refuse = (message: string) => new SiteRefused('theme_invalid', message);

function oneOf<T extends string>(list: readonly T[], v: unknown, field: string): T {
  if (typeof v === 'string' && (list as readonly string[]).includes(v)) return v as T;
  throw refuse(`${field} takes ${list.join(', ')}.`);
}

function fontOf(id: unknown, field: string) {
  const font = SITE_FONTS.find((f) => f.id === id);
  if (font?.retired)
    throw refuse(
      `${font.label} is no longer offered; the nearest is ${siteFont(font.instead).label} (${font.instead}).`,
    );
  if (!font) throw refuse(`${field} takes a face: ${HEADING_FONTS.map((f) => f.id).join(', ')}.`);
  return font;
}

/** From this size at Desktop, px, a theme's biggest heading is very large for most sites. */
const VERY_LARGE_PX = 60;

/** What to say where a change leaves headings very large, or null. */
function largeHeadings(t: SiteTheme): string | null {
  const { desktop, phone } = textStyleSpec(t, 'display');
  return desktop >= VERY_LARGE_PX
    ? `headings come out very large (the biggest ${Math.round(desktop)} px on a desktop, ${Math.round(phone)} px on a phone): most sites suit a scale of 1.25 to 1.33`
    : null;
}

function numberIn(v: unknown, min: number, max: number, field: string): number {
  if (typeof v !== 'number' || !Number.isFinite(v) || v < min || v > max)
    throw refuse(`${field} takes a number from ${min} to ${max}.`);
  return v;
}

/** The theme after a `theme` change, and what it did in words. */
export function themeAfter(theme: SiteTheme, c: ThemeChange): { theme: SiteTheme; said: string[] } {
  let t = theme;
  const said: string[] = [];
  if (c.preset !== undefined) {
    const preset = THEME_PRESETS.find((p) => p.id === c.preset);
    if (!preset) throw refuse(`preset takes ${THEME_PRESETS.map((p) => p.id).join(', ')}.`);
    t = applyPreset(t, preset);
    said.push(`${preset.label} theme`);
  }
  if (c.heading !== undefined) {
    const font = fontOf(c.heading, 'heading');
    const weight = font.weights.includes(t.type.headingWeight)
      ? t.type.headingWeight
      : font.weights[font.weights.length - 1]!;
    t = editType(t, { heading: font.id, headingWeight: weight });
    said.push(`headings in ${font.label}`);
  }
  if (c.body !== undefined) {
    const font = fontOf(c.body, 'body');
    // Paragraphs are set in text faces only (theme-studio.md "Readable type").
    if (!font.text)
      throw refuse(
        `${font.label} is for headings only; body takes ${BODY_FONTS.map((f) => f.id).join(', ')}.`,
      );
    t = editType(t, { body: font.id });
    said.push(`body in ${font.label}`);
  }
  if (c.headingWeight !== undefined) {
    const font = siteFont(t.type.heading);
    if (!font.weights.includes(c.headingWeight))
      throw refuse(`headingWeight takes ${font.label}'s weights: ${font.weights.join(', ')}.`);
    t = editType(t, { headingWeight: c.headingWeight });
    said.push(`heading weight ${c.headingWeight}`);
  }
  if (c.capitals !== undefined) {
    if (typeof c.capitals !== 'boolean') throw refuse('capitals takes true or false.');
    t = setCapitals(t, c.capitals);
    said.push(c.capitals ? 'headings in capitals' : 'headings in mixed case');
  }
  if (c.scale !== undefined) {
    t = editType(t, { scale: numberIn(c.scale, SCALE_MIN, SCALE_MAX, 'scale') });
    said.push(`scale ${c.scale}`);
  }
  if (c.baseSize !== undefined) {
    t = editType(t, { baseSize: numberIn(c.baseSize, BASE_SIZE_MIN, BASE_SIZE_MAX, 'baseSize') });
    said.push(`body size ${c.baseSize}`);
  }
  if (c.scale !== undefined || c.baseSize !== undefined) {
    const large = largeHeadings(t);
    if (large) said.push(large);
  }
  if (c.posterHeadings !== undefined) {
    if (typeof c.posterHeadings !== 'boolean') throw refuse('posterHeadings takes true or false.');
    t = setPosterHeadings(t, c.posterHeadings);
    said.push(c.posterHeadings ? 'poster headings on' : 'poster headings off');
  }
  if (c.palette !== undefined) {
    if (typeof c.palette !== 'object' || c.palette === null)
      throw refuse('palette is { role: "#rrggbb" }.');
    for (const [role, hex] of Object.entries(c.palette)) {
      const r = oneOf(PALETTE_ROLES, role, 'palette');
      const colour = typeof hex === 'string' ? normaliseHex(hex) : null;
      if (!colour) throw refuse(`palette.${role} takes a colour as #rrggbb.`);
      t = editColour(t, r, colour);
    }
    said.push(`palette ${Object.keys(c.palette).join(', ')}`);
  }
  if (c.locks !== undefined) {
    if (!Array.isArray(c.locks)) throw refuse(`locks takes a list of ${PALETTE_ROLES.join(', ')}.`);
    const locks = [
      ...new Set(c.locks.map((r) => oneOf(PALETTE_ROLES, r, 'locks'))),
    ] as PaletteRole[];
    const { locks: _old, ...rest } = t;
    t = locks.length ? { ...rest, locks } : rest;
    said.push(locks.length ? `locked ${locks.join(', ')}` : 'no roles locked');
  }
  if (c.shape !== undefined) {
    t = editTheme(t, { shape: oneOf<ThemeShape>(THEME_SHAPES, c.shape, 'shape') });
    said.push(`${c.shape} corners`);
  }
  if (c.motion !== undefined) {
    t = editTheme(t, { motion: oneOf<ThemeMotion>(THEME_MOTIONS, c.motion, 'motion') });
    said.push(`motion ${c.motion}`);
  }
  if (c.darkMode !== undefined) {
    t = setDarkMode(t, oneOf<DarkMode>(DARK_MODES, c.darkMode, 'darkMode'));
    said.push(`dark mode for visitors ${c.darkMode}`);
  }
  if (c.transition !== undefined) {
    t = setTransition(t, {
      transition: oneOf<PageTransition>(PAGE_TRANSITIONS, c.transition, 'transition'),
    });
    said.push(`page transition ${c.transition}`);
  }
  if (c.transitionSpeed !== undefined) {
    t = setTransition(t, {
      transitionSpeed: oneOf<TransitionSpeed>(
        TRANSITION_SPEEDS,
        c.transitionSpeed,
        'transitionSpeed',
      ),
    });
    said.push(`page transition speed ${c.transitionSpeed}`);
  }
  // `fixContrast` alone changes the theme's colours or the words' own, so it reads the whole site (fixedContrast).
  if (!said.length && !c.fixContrast)
    throw new SiteRefused('invalid_change', 'theme changes nothing: give a field to change.');
  return { theme: t, said };
}

const pairs = (n: number) => `${n} colour ${n === 1 ? 'pair' : 'pairs'}`;

/** `fixContrast`: the site with what is hard to read fixed, and in words what was fixed and what it can't fix. */
export function fixedContrast(site: Site): { site: Site; said: string } {
  const fix = fixSiteContrast(site);
  if (!fix.fixed && !fix.left.length) return { site, said: 'contrast already passes' };
  const said = [
    fix.fixed ? `contrast fixed for ${pairs(fix.fixed)}` : null,
    fix.left.length
      ? `contrast it can't fix: ${contrastLines(fix.site, fix.left, kindLabel).join('; ')} (unlock a colour, or change its background)`
      : null,
  ].filter(Boolean);
  return { site: fix.site, said: said.join('; ') };
}
