// A brand kit (liveworkspace/docs/specs/003-accounts/brand-kit.md): a person's or a team's logos, named colours and
// heading and body faces, kept by accounts and worn by the apps. Plain data: the shape, its limits, the owner and
// scope names accounts keeps it under, and the one reader both sides run (`parseBrandKit`), which keeps what is valid
// and drops the rest, so a kit written by an older or newer client never breaks a reader.

import { cutText } from '@liveworkspace/model-core/text-cut';

export const BRAND_ROLES = ['primary', 'accent', 'highlight', 'light', 'dark', 'other'] as const;
export type BrandRole = (typeof BRAND_ROLES)[number];

/** Each role as people read it. */
export const BRAND_ROLE_LABELS: Record<BrandRole, string> = {
  primary: 'Primary',
  accent: 'Accent',
  highlight: 'Highlight',
  light: 'Light Ground',
  dark: 'Dark Ground',
  other: 'Other',
};

export type BrandColour = { name: string; hex: string; role: BrandRole };

export type BrandKit = {
  // Empty: a team's kit is called by the team's name, a person's "My Kit".
  name: string;
  // Inline raster pictures (`data:image/png|webp|jpeg;base64,…`), for light pages and dark ones.
  logos: { light: string | null; dark: string | null };
  colours: BrandColour[];
  // Ids of the shared typefaces (@liveworkspace/model-core/fonts).
  fonts: { heading: string; body: string };
  // A team's Start New Team Documents Branded; a person's kit keeps it false.
  startBranded: boolean;
};

export const BRAND_KIT_NAME_MAX = 60;
export const BRAND_COLOUR_NAME_MAX = 24;
export const BRAND_COLOURS_MAX = 10;
// Under the settings row's 16 KB with its JSON (0003_settings.sql).
export const BRAND_LOGO_MAX_CHARS = 15_000;
// The most a save's body may be: two logos, the kit and its JSON, with room.
export const BRAND_KIT_BODY_MAX = 49_152;
export const BRAND_DEFAULT_FONT = 'inter';

/** The settings scopes a kit is kept under: the kit, then each logo. */
export const BRAND_KIT_SCOPE = 'brand-kit';
export const BRAND_LOGO_SCOPES = {
  light: 'brand-kit-logo-light',
  dark: 'brand-kit-logo-dark',
} as const;

/** The settings owner a kit is kept under: an account's id, or `team:<id>`. */
export function brandKitOwner(kind: 'account' | 'team', id: string): string {
  return kind === 'team' ? `team:${id}` : id;
}

export function emptyBrandKit(): BrandKit {
  return {
    name: '',
    logos: { light: null, dark: null },
    colours: [],
    fonts: { heading: BRAND_DEFAULT_FONT, body: BRAND_DEFAULT_FONT },
    startBranded: false,
  };
}

const LOGO_PREFIXES = [
  'data:image/png;base64,',
  'data:image/webp;base64,',
  'data:image/jpeg;base64,',
];
const HEX = /^#[0-9a-f]{6}$/;
const FONT_ID = /^[a-z0-9-]{1,40}$/;

// The base64 alphabet, walked once: no regex over a 15 000-character value.
function isBase64(text: string, from: number): boolean {
  if (text.length <= from) return false;
  for (let i = from; i < text.length; i++) {
    const c = text.charCodeAt(i);
    const ok =
      (c >= 65 && c <= 90) || // A-Z
      (c >= 97 && c <= 122) || // a-z
      (c >= 48 && c <= 57) || // 0-9
      c === 43 || // +
      c === 47 || // /
      c === 61; // =
    if (!ok) return false;
  }
  return true;
}

/** Whether a value may be a kit's logo: a PNG, WebP or JPEG inline, base64, at most BRAND_LOGO_MAX_CHARS. */
export function isBrandLogo(value: unknown): value is string {
  if (typeof value !== 'string' || value.length > BRAND_LOGO_MAX_CHARS) return false;
  const prefix = LOGO_PREFIXES.find((p) => value.startsWith(p));
  return prefix !== undefined && isBase64(value, prefix.length);
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);

const cut = (value: unknown, max: number): string =>
  typeof value === 'string' ? cutText(value.trim(), max).trim() : '';

function parseColour(value: unknown): BrandColour | null {
  if (!isRecord(value) || typeof value.hex !== 'string') return null;
  const hex = value.hex.toLowerCase();
  if (!HEX.test(hex)) return null;
  const role = (BRAND_ROLES as readonly unknown[]).includes(value.role)
    ? (value.role as BrandRole)
    : 'other';
  return { name: cut(value.name, BRAND_COLOUR_NAME_MAX) || BRAND_ROLE_LABELS[role], hex, role };
}

const fontOf = (value: unknown): string =>
  typeof value === 'string' && FONT_ID.test(value) ? value : BRAND_DEFAULT_FONT;

/** A kit as read from anywhere: null for anything that is no object; otherwise every valid part kept, the rest
 *  dropped or put back to its default. */
export function parseBrandKit(value: unknown): BrandKit | null {
  if (!isRecord(value)) return null;
  const logos = isRecord(value.logos) ? value.logos : {};
  const fonts = isRecord(value.fonts) ? value.fonts : {};
  const colours: BrandColour[] = [];
  if (Array.isArray(value.colours)) {
    for (const entry of value.colours) {
      if (colours.length >= BRAND_COLOURS_MAX) break;
      const colour = parseColour(entry);
      if (colour) colours.push(colour);
    }
  }
  return {
    name: cut(value.name, BRAND_KIT_NAME_MAX),
    logos: {
      light: isBrandLogo(logos.light) ? logos.light : null,
      dark: isBrandLogo(logos.dark) ? logos.dark : null,
    },
    colours,
    fonts: { heading: fontOf(fonts.heading), body: fontOf(fonts.body) },
    startBranded: value.startBranded === true,
  };
}

/** A kit with nothing in it: saved, it is no kit. */
export function isEmptyBrandKit(kit: BrandKit): boolean {
  return (
    !kit.name &&
    !kit.logos.light &&
    !kit.logos.dark &&
    kit.colours.length === 0 &&
    kit.fonts.heading === BRAND_DEFAULT_FONT &&
    kit.fonts.body === BRAND_DEFAULT_FONT &&
    !kit.startBranded
  );
}

/** The first colour with `role`, else undefined. */
export function brandColourOf(kit: BrandKit, role: BrandRole): BrandColour | undefined {
  return kit.colours.find((c) => c.role === role);
}

/** A kit's logo for a page of one tone, falling back to the other. */
export function brandLogoFor(kit: BrandKit, dark: boolean): string | null {
  return dark ? (kit.logos.dark ?? kit.logos.light) : (kit.logos.light ?? kit.logos.dark);
}

/** What the kit is called where it is offered: its name, else the team's, else "My Kit". */
export function brandKitLabel(kit: BrandKit, teamName?: string | null): string {
  return kit.name || teamName || 'My Kit';
}

/** The answer of a kit's read (`GET …/brand-kit`). */
export type BrandKitAnswer = { kit: BrandKit | null; canEdit: boolean };
