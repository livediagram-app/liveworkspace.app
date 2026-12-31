// Server-side link "unfurl" for every product's link cards: the static editor can't read cross-origin page HTML,
// so the api Worker fetches the page (unfurl-fetch.ts) and extracts title / og:image / site name / favicon. This
// module is the pure part, safe in any runtime: the result's shape, the SSRF guard and the normalising. A
// product's route keeps the routing, its rate limit and its User-Agent.

import { classifyHost } from '@liveworkspace/model-core/private-host';

// The fields a link card shows; only the resolved url is always there (the card falls back to the bare URL).
export type UnfurlResult = {
  url: string;
  title?: string;
  siteName?: string;
  description?: string;
  image?: string;
  favicon?: string;
};

// --- Pure helpers (unit-tested) -------------------------------------------

// True for a hostname we must NOT fetch: a private, loopback, link-local, metadata or reserved address, or an
// internal name. The platform's one rule (model-core's private-host), so a host the webhooks or the image upload
// refuse is refused here too. Workers don't sit on a private network, but we still refuse to fetch (or return data
// from) these.
export function isBlockedHost(hostname: string): boolean {
  return classifyHost(hostname).private;
}

// Parse + validate a target for SSRF safety. Returns the URL only when it's a
// public http(s) target; null for a bad/non-http/blocked-host URL.
export function parsePublicHttpUrl(raw: string): URL | null {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return null;
  }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
  if (isBlockedHost(u.hostname)) return null;
  return u;
}

/** Whether a page lets any website show it in a frame, by its answer's headers: `frame-ancestors` when its policy has
 *  one (browsers then ignore X-Frame-Options), else X-Frame-Options. A list of names is a refusal: ours isn't on it. */
export function letsFrame(headers: Headers): boolean {
  const policy = headers.get('content-security-policy') ?? '';
  // Several policies arrive joined by a comma; every one of them must allow.
  const lists = policy
    .split(/[;,]/)
    .map((d) => d.trim().toLowerCase().split(' ').filter(Boolean))
    .filter((d) => d[0] === 'frame-ancestors')
    .map((d) => d.slice(1));
  if (lists.length) return lists.every((l) => l.includes('*') || l.includes('https:'));
  return !(headers.get('x-frame-options') ?? '').trim();
}

const REFERENCES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: '\u00a0',
  ndash: '\u2013',
  mdash: '\u2014',
  lsquo: '\u2018',
  rsquo: '\u2019',
  ldquo: '\u201c',
  rdquo: '\u201d',
  hellip: '\u2026',
  middot: '\u00b7',
  bull: '\u2022',
  copy: '\u00a9',
  reg: '\u00ae',
  trade: '\u2122',
};

/** A page's own words, its character references read. HTMLRewriter hands back text and attributes as written. One pass, so
 *  `&amp;lt;` is `&lt;`; one it doesn't know is kept as written. Only buildUnfurlResult calls it: what this module
 *  answers is read already, and reading it again would change it. */
function readReferences(value: string): string {
  return value.replace(/&(#x[0-9a-f]{1,6}|#[0-9]{1,7}|[a-z]{2,8});/gi, (whole, ref: string) => {
    if (ref[0] !== '#') return REFERENCES[ref] ?? whole;
    const hex = ref[1] === 'x' || ref[1] === 'X';
    const code = parseInt(ref.slice(hex ? 2 : 1), hex ? 16 : 10);
    const surrogate = code >= 0xd800 && code <= 0xdfff;
    return code > 0 && code <= 0x10ffff && !surrogate ? String.fromCodePoint(code) : whole;
  });
}

// The raw <head> fields the fetch collects (unfurl-fetch.ts), references and all; everything optional.
export type CollectedMeta = {
  title?: string;
  ogTitle?: string;
  ogSiteName?: string;
  ogImage?: string;
  ogDescription?: string;
  metaDescription?: string;
  iconHref?: string;
};

// Normalise collected fields into the public result against the final
// (post-redirect) URL: prefer og:* over the bare tags, read their character
// references (once, here, for every app), resolve relative image/favicon to absolute, fall back to /favicon.ico.
export function buildUnfurlResult(collected: CollectedMeta, finalUrl: string): UnfurlResult {
  let base: URL | null = null;
  try {
    base = new URL(finalUrl);
  } catch {
    base = null;
  }
  const abs = (href?: string): string | undefined => {
    if (!href || !base) return undefined;
    try {
      return new URL(readReferences(href), base).toString();
    } catch {
      return undefined;
    }
  };
  const clean = (s?: string) => {
    const t = s === undefined ? undefined : readReferences(s).trim();
    return t && t.length > 0 ? t : undefined;
  };
  return {
    url: finalUrl,
    title: clean(collected.ogTitle) ?? clean(collected.title),
    siteName: clean(collected.ogSiteName),
    description: clean(collected.ogDescription) ?? clean(collected.metaDescription),
    image: abs(collected.ogImage),
    favicon: abs(collected.iconHref) ?? abs('/favicon.ico'),
  };
}
