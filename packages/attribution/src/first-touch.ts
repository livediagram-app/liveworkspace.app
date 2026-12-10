// A browser's first touch (liveworkspace/docs/specs/008-telemetry/telemetry.md "Where sign-ups come from"): where it
// came from the first time it landed on an app or on liveworkspace.app, kept once in a first-party cookie and never
// overwritten. The boot script (boot-script.ts) writes it; an app's api reads it when it counts a sign-up.
//
// Worker-safe: nothing here touches window or document.

/** The cookie, on the app's registrable domain, path `/`. */
export const FIRST_TOUCH_COOKIE = 'lw_first_touch';

/** The query parameter a link to another of the sites carries the first touch in. */
export const FIRST_TOUCH_CARRY_PARAM = 'lw_ft';

/** 90 days. */
export const FIRST_TOUCH_MAX_AGE_SECONDS = 90 * 24 * 60 * 60;

/** The longest value cleaned into a field. */
export const FIRST_TOUCH_FIELD_MAX = 64;

/** The longest encoded first touch read from a cookie or a carried link. */
export const FIRST_TOUCH_ENCODED_MAX = 600;

/** What the landing page was. */
export const LANDINGS = ['share', 'embed', 'comparison', 'invite', 'template'] as const;
export type Landing = (typeof LANDINGS)[number];

export type FirstTouch = {
  /** utm_source */
  source: string;
  /** utm_medium */
  medium: string;
  /** utm_campaign */
  campaign: string;
  /** ref */
  ref: string;
  /** document.referrer's host, when it was another site's */
  referrer: string;
  /** the kind of page landed on, or '' */
  landing: Landing | '';
};

// The fields' one-letter keys in the encoded form, the boot script's too.
export const FIELD_KEYS = {
  source: 's',
  medium: 'm',
  campaign: 'c',
  ref: 'r',
  referrer: 'h',
  landing: 'k',
} as const satisfies Record<keyof FirstTouch, string>;

/** Lower case, anything outside a-z 0-9 . _ - as `-`, at most 64 characters: the boot script's `clean`. */
export function cleanField(value: string | null | undefined): string {
  if (!value) return '';
  return value
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, '-')
    .slice(0, FIRST_TOUCH_FIELD_MAX);
}

/** The encoded form: the fields as a query string, empty ones left out (the cookie holds it URI-encoded). */
export function encodeFirstTouch(touch: FirstTouch): string {
  const params = new URLSearchParams();
  for (const [field, key] of Object.entries(FIELD_KEYS) as [keyof FirstTouch, string][]) {
    const value = cleanField(touch[field]);
    if (value) params.set(key, value);
  }
  return params.toString();
}

/** A first touch from its encoded form (URI-decoded already), or null when it holds no known field. */
export function parseFirstTouch(encoded: string | null | undefined): FirstTouch | null {
  if (!encoded || encoded.length > FIRST_TOUCH_ENCODED_MAX) return null;
  let params: URLSearchParams;
  try {
    params = new URLSearchParams(encoded);
  } catch {
    return null;
  }
  const landing = cleanField(params.get(FIELD_KEYS.landing));
  const touch: FirstTouch = {
    source: cleanField(params.get(FIELD_KEYS.source)),
    medium: cleanField(params.get(FIELD_KEYS.medium)),
    campaign: cleanField(params.get(FIELD_KEYS.campaign)),
    ref: cleanField(params.get(FIELD_KEYS.ref)),
    referrer: cleanField(params.get(FIELD_KEYS.referrer)),
    landing: (LANDINGS as readonly string[]).includes(landing) ? (landing as Landing) : '',
  };
  // A cookie that only says "nothing" (`k=` alone, or a bare `d=1`) is a direct landing, kept as `d=1`.
  if (params.get('d') === '1') return touch;
  return Object.values(touch).some(Boolean) ? touch : null;
}

/** The first touch in a request's Cookie header, or null. */
export function firstTouchFromCookies(cookieHeader: string | null | undefined): FirstTouch | null {
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(';')) {
    const eq = part.indexOf('=');
    if (eq <= 0 || part.slice(0, eq).trim() !== FIRST_TOUCH_COOKIE) continue;
    const raw = part.slice(eq + 1).trim();
    if (raw.length > FIRST_TOUCH_ENCODED_MAX * 3) return null;
    try {
      return parseFirstTouch(decodeURIComponent(raw));
    } catch {
      return null;
    }
  }
  return null;
}
