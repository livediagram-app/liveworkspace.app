// The headers every answer carries (docs/specs/040-publishing/hosting.md "Headers"): a strict CSP with no inline and no
// third party (a published page has neither), HSTS on a custom domain, and the rest. Pure.

import type { SiteRecord } from '@livesites/api-schema/publish';

export function contentSecurityPolicy(frameOrigins: readonly string[] = []): string {
  return [
    "default-src 'none'",
    "img-src 'self' data:",
    // A background video plays only the site's own copy (hosting.md "Videos").
    "media-src 'self'",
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

export const HSTS_CUSTOM = 'max-age=31536000';

/** The security headers for a site's answer, or the host's own pages (`site` null). */
export function securityHeaders(
  site: Pick<SiteRecord, 'frameOrigins'> | null,
  free: boolean,
  secure = true,
): Headers {
  const h = new Headers();
  h.set('Content-Security-Policy', contentSecurityPolicy(site?.frameOrigins));
  // A free address's host is the app's, and HSTS names a whole host: a site's path may not set the editor's policy, so
  // it sets none. Over plain http (local development) HSTS means nothing and is left off.
  if (secure && !free) h.set('Strict-Transport-Security', HSTS_CUSTOM);
  h.set('X-Content-Type-Options', 'nosniff');
  h.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  h.set('X-Frame-Options', 'DENY');
  h.set('Cross-Origin-Opener-Policy', 'same-origin');
  h.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  return h;
}
