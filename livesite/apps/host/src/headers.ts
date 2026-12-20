// The headers every answer carries (docs/specs/040-publishing/hosting.md "Headers"): a strict CSP with no inline and no
// third party (a published page has neither), HSTS by kind of address, and the rest. Pure.

import type { SiteRecord } from '@livesite/api-schema/publish';

export function contentSecurityPolicy(frameOrigins: readonly string[] = []): string {
  return [
    "default-src 'none'",
    "img-src 'self' data:",
    "style-src 'self'",
    "font-src 'self'",
    "script-src 'self'",
    "connect-src 'self'",
    "manifest-src 'self'",
    ...(frameOrigins.length ? [`frame-src ${frameOrigins.join(' ')}`] : []),
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    'upgrade-insecure-requests',
  ].join('; ');
}

export const HSTS_FREE = 'max-age=63072000; includeSubDomains; preload';
export const HSTS_CUSTOM = 'max-age=31536000';

/** The security headers for a site's answer, or the host's own pages (`site` null). */
export function securityHeaders(
  site: Pick<SiteRecord, 'hsts' | 'frameOrigins'> | null,
  free: boolean,
  secure = true,
): Headers {
  const h = new Headers();
  h.set('Content-Security-Policy', contentSecurityPolicy(site?.frameOrigins));
  // Over plain http (local development) HSTS means nothing and is left off.
  if (secure)
    h.set(
      'Strict-Transport-Security',
      (site?.hsts ?? (free ? 'free' : 'custom')) === 'free' ? HSTS_FREE : HSTS_CUSTOM,
    );
  h.set('X-Content-Type-Options', 'nosniff');
  h.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  h.set('X-Frame-Options', 'DENY');
  h.set('Cross-Origin-Opener-Policy', 'same-origin');
  h.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), interest-cohort=()');
  return h;
}
