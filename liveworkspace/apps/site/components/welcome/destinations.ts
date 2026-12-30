// Where the welcome may send someone (liveworkspace/docs/specs/003-accounts/onboarding.md "Behaviour"): every address
// it navigates to, from the page's own `next`, the settings or the server, passes here first. A path on this site
// passes, normalised as the browser resolves it (the shared sameOriginPath: no `//`, `/\`, scheme, backslash or control
// character); a full address passes only on one of the products' own origins, which come from the site's registry,
// never from the address bar. Anything else goes to Home.
import { hasControlOrSpace, sameOriginPath } from '@liveworkspace/auth-client/return-path';
import { appOrigin, workspaceOrigin } from '@/lib/explorer/page-app';
import { ALL_WELCOME_APPS } from './stage-parts';

/** Where a refused destination goes instead. */
export const DESTINATION_FALLBACK = '/explorer';

/** The origins the welcome may leave for: this page's, liveworkspace.app's and each app's. */
export function productOrigins(): ReadonlySet<string> {
  return new Set([window.location.origin, workspaceOrigin(), ...ALL_WELCOME_APPS.map(appOrigin)]);
}

/** The destination when it is safe to navigate to, else Home. */
export function safeDestination(
  href: string | null | undefined,
  origins: ReadonlySet<string> = productOrigins(),
): string {
  const path = sameOriginPath(href);
  if (path !== null) return path;
  if (typeof href !== 'string' || href.includes('\\') || hasControlOrSpace(href)) {
    return DESTINATION_FALLBACK;
  }
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return DESTINATION_FALLBACK;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return DESTINATION_FALLBACK;
  if (!origins.has(url.origin) || url.username || url.password) return DESTINATION_FALLBACK;
  return url.href;
}
