// The built-in logo marks (docs/specs/030-site/section-library.md "A logo may be a picture"): twelve invented marks,
// never a real brand's, each a small symbol drawn beside its logo's name in a lettering of its own, so a fresh Logos
// section reads as a real logo cloud. The symbol is in the logo's text colour (`currentColor`) with one detail in the
// theme's accent, so it follows every theme and the section's Colours. Pure strings; no script, no style attribute.
import { LOGO_MARK_IDS, type LogoMarkId } from './types';

/** How a mark sets its name: 1 bold and tight, 2 capitals spaced out, 3 a serif italic, 4 heavy lower case. */
export type LogoLettering = 1 | 2 | 3 | 4;

export type LogoMark = { id: LogoMarkId; label: string; lettering: LogoLettering };

const C = 'currentColor';
const A = 'var(--ls-accent)';

// Each symbol on a 32 by 32 grid.
const SYMBOL: Readonly<Record<LogoMarkId, string>> = {
  orbit: `<circle cx="16" cy="16" r="6" fill="${A}"/><ellipse cx="16" cy="16" rx="14" ry="6.5" fill="none" stroke="${C}" stroke-width="2.6" transform="rotate(-28 16 16)"/>`,
  summit: `<path d="M1.5 28 12 9.5l6.2 10.4 3.3-5.4L30.5 28Z" fill="${C}"/><circle cx="24.5" cy="6.5" r="3.6" fill="${A}"/>`,
  bloom: `<circle cx="16" cy="9" r="6.4" fill="${C}"/><circle cx="23" cy="16" r="6.4" fill="${C}"/><circle cx="16" cy="23" r="6.4" fill="${C}"/><circle cx="9" cy="16" r="6.4" fill="${C}"/><circle cx="16" cy="16" r="3.6" fill="${A}"/>`,
  strata: `<rect x="3" y="4.5" width="21" height="6.4" rx="3.2" fill="${C}"/><rect x="8" y="12.8" width="21" height="6.4" rx="3.2" fill="${A}"/><rect x="3" y="21.1" width="21" height="6.4" rx="3.2" fill="${C}"/>`,
  tide: `<path d="M3 12.5c3.3-4.2 6.7-4.2 10 0s6.7 4.2 10 0 4.6-3.2 6-2.4" fill="none" stroke="${C}" stroke-width="3.2" stroke-linecap="round"/><path d="M3 21.5c3.3-4.2 6.7-4.2 10 0s6.7 4.2 10 0 4.6-3.2 6-2.4" fill="none" stroke="${A}" stroke-width="3.2" stroke-linecap="round"/>`,
  hexa: `<path d="M16 3.5 26.8 9.75v12.5L16 28.5 5.2 22.25V9.75Z" fill="none" stroke="${C}" stroke-width="3.2" stroke-linejoin="round"/><circle cx="16" cy="16" r="4.2" fill="${A}"/>`,
  spark: `<path d="M14 3c1.1 8 4.6 11.5 12.6 12.6C18.6 16.7 15.1 20.2 14 28.2 12.9 20.2 9.4 16.7 1.4 15.6 9.4 14.5 12.9 11 14 3Z" fill="${C}"/><circle cx="26.5" cy="5.5" r="3" fill="${A}"/>`,
  arch: `<path d="M3.5 28.5V16a12.5 12.5 0 0 1 25 0v12.5h-6.4V16a6.1 6.1 0 0 0-12.2 0v12.5Z" fill="${C}"/><circle cx="16" cy="23.5" r="3.4" fill="${A}"/>`,
  link: `<circle cx="11.5" cy="16" r="7.8" fill="none" stroke="${C}" stroke-width="3.4"/><circle cx="20.5" cy="16" r="7.8" fill="none" stroke="${A}" stroke-width="3.4"/>`,
  facet: `<path d="M16 2 30 16 16 30 2 16Z" fill="${C}"/><path d="M16 2 30 16H16Z" fill="${A}"/>`,
  sprout: `<path d="M16 29.5V15" fill="none" stroke="${C}" stroke-width="3" stroke-linecap="round"/><path d="M16 17C16 8.6 10.6 4 2.5 4c0 8.4 5.4 13 13.5 13Z" fill="${C}"/><path d="M16 14.5c0-6.6 4.2-10.5 13.5-10.5 0 7.2-4.6 10.5-13.5 10.5Z" fill="${A}"/>`,
  quad: `<rect x="3" y="3" width="12" height="12" rx="3.4" fill="${C}"/><rect x="17" y="3" width="12" height="12" rx="3.4" fill="${C}"/><rect x="3" y="17" width="12" height="12" rx="3.4" fill="${C}"/><circle cx="23" cy="23" r="6" fill="${A}"/>`,
};

const NAMES: Readonly<Record<LogoMarkId, [string, LogoLettering]>> = {
  orbit: ['Orbit', 1],
  summit: ['Summit', 2],
  bloom: ['Bloom', 3],
  strata: ['Strata', 4],
  tide: ['Tide', 1],
  hexa: ['Hexa', 2],
  spark: ['Spark', 4],
  arch: ['Arch', 3],
  link: ['Link', 1],
  facet: ['Facet', 2],
  sprout: ['Sprout', 3],
  quad: ['Quad', 4],
};

/** Every built-in logo mark, in the picker's order. */
export const LOGO_MARKS: readonly LogoMark[] = LOGO_MARK_IDS.map((id) => ({
  id,
  label: NAMES[id][0],
  lettering: NAMES[id][1],
}));

/** The mark an id names, or null for one that is not a mark. */
export function logoMark(id: string | undefined): LogoMark | null {
  return LOGO_MARKS.find((m) => m.id === id) ?? null;
}

/** A mark's symbol as an SVG, as tall as its box; decorative (the logo's name is its name). */
export function logoMarkSvg(id: LogoMarkId): string {
  return `<svg viewBox="0 0 32 32" aria-hidden="true" focusable="false">${SYMBOL[id] ?? SYMBOL.orbit}</svg>`;
}

/** The first mark none of `used` shows (a new logo's), else the one after the last used, round again. */
export function nextLogoMark(used: readonly (string | undefined)[]): LogoMarkId {
  const free = LOGO_MARK_IDS.find((id) => !used.includes(id));
  if (free) return free;
  const last = LOGO_MARK_IDS.indexOf(used[used.length - 1] as LogoMarkId);
  return LOGO_MARK_IDS[(last + 1) % LOGO_MARK_IDS.length]!;
}
