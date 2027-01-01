// The headers every answer carries (docs/specs/040-publishing/hosting.md "Headers"): a strict CSP with no inline and no
// third party (a published page has neither), HSTS on a custom domain, and the rest. Pure.

import { FRAME_ORIGIN, type SiteRecord } from '@livesites/api-schema/publish';

/** A free address's sandbox (hosting.md "Headers"): its pages share the editor's origin, so each gets an opaque origin
 *  of its own. Scripts, forms, new tabs, downloads and mailto: or tel: links work; `allow-same-origin` is never given,
 *  so nothing there reads the app's cookies or storage, reaches its windows or calls its api as the visitor. */
export const FREE_ADDRESS_SANDBOX =
  'sandbox allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox allow-downloads allow-top-navigation-to-custom-protocols';

const BASE_URI = "base-uri 'none'";

export function contentSecurityPolicy(
  sandboxed = false,
  /** The app's origin on a custom domain: a form's post is sent on there for the person check (hosting.md). */
  checkOrigin: string | null = null,
): string {
  return [
    ...(sandboxed ? [FREE_ADDRESS_SANDBOX] : []),
    "default-src 'none'",
    "img-src 'self' data:",
    // A background video plays only the site's own copy (hosting.md "Videos").
    "media-src 'self'",
    "style-src 'self'",
    "font-src 'self'",
    "script-src 'self'",
    "connect-src 'self'",
    "manifest-src 'self'",
    BASE_URI,
    checkOrigin ? `form-action 'self' ${checkOrigin}` : "form-action 'self'",
    "frame-ancestors 'none'",
    'upgrade-insecure-requests',
  ].join('; ');
}

export const HSTS_CUSTOM = 'max-age=31536000';

/** A page's headers with the frames it may show (hosting.md "Headers"): the origins the build kept beside its file that
 *  are on the site's own list too. None on a free address, where a frame would inherit the sandbox and stay blank.
 *  Anything that is not a plain origin is dropped, so nothing kept with a file can add to the policy. `local` lets a
 *  development stack's apps, on http, in. */
export function withFrames(
  security: Headers,
  site: Pick<SiteRecord, 'frameOrigins'>,
  frames: string | undefined,
  { free, local }: { free: boolean; local: boolean },
): Headers {
  if (!frames || free) return security;
  const allowed = new Set(site.frameOrigins);
  const origins = frames
    .split(' ')
    .filter((o) => allowed.has(o) && (FRAME_ORIGIN.test(o) || (local && LOCAL_ORIGIN.test(o))));
  if (!origins.length) return security;
  const h = new Headers(security);
  const policy = h.get('Content-Security-Policy') ?? '';
  h.set(
    'Content-Security-Policy',
    policy.replace(BASE_URI, `frame-src ${origins.join(' ')}; ${BASE_URI}`),
  );
  return h;
}
const LOCAL_ORIGIN = /^http:\/\/localhost:\d{2,5}$/;

/** The security headers for a site's answer, or the host's own pages. */
export function securityHeaders(
  free: boolean,
  secure = true,
  checkOrigin: string | null = null,
): Headers {
  const h = new Headers();
  h.set('Content-Security-Policy', contentSecurityPolicy(free, free ? null : checkOrigin));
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

/** Whether a free address's answer is one its own sandboxed page reads with `fetch` or as a manifest (JSON: the docs
 *  search's index, a form's answer; a video file's captions), which an opaque origin can read only with `Access-Control-Allow-Origin`. */
export function readAcrossSandbox(contentType: string | null): boolean {
  return /^(application\/(json|manifest\+json)|text\/vtt)\b/i.test(contentType ?? '');
}
