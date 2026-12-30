// The Preview's addresses (docs/specs/004-interface-design/site-editor.md "Preview"): a site's draft at
// `/site/<id>/preview`, each page of it at `/site/<id>/preview/<route>`. The editor's one placeholder page serves them
// (docs/specs/007-editor/new-site-route.md "Route map") and draws the Preview in the editor's place.

const PREVIEW = /^\/site\/[^/?#]+\/preview(?:\/(.*))?$/;

/** The page route a Preview address shows (`/` for the home page), or null for an address that is no Preview. */
export function previewRouteFromPath(pathname: string): string | null {
  const match = PREVIEW.exec(pathname);
  if (!match) return null;
  const rest = (match[1] ?? '').replace(/\/+$/, '');
  if (!rest) return '/';
  try {
    return `/${decodeURIComponent(rest)}`;
  } catch {
    return `/${rest}`;
  }
}

/** The Preview's address of a page route on a site. */
export function previewHref(siteId: string, route = '/'): string {
  const base = `/site/${encodeURIComponent(siteId)}/preview`;
  const path = route.replace(/^\/+|\/+$/g, '');
  return path ? `${base}/${path.split('/').map(encodeURIComponent).join('/')}` : base;
}

/** The editor's own address of a site, where Back to Editor goes. */
export function editorHref(siteId: string): string {
  return `/site/${encodeURIComponent(siteId)}`;
}

/** The one browser tab a site's Preview opens in, so pressing Preview again brings it back rather than another. */
export function previewWindowName(siteId: string): string {
  return `livesites-preview-${siteId.replace(/[^A-Za-z0-9_-]/g, '')}`;
}
