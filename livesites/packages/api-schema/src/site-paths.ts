// A site's own page in the editor (the router serves the editor at /site/<id>).
export function sitePath(siteId: string): string {
  return `/site/${encodeURIComponent(siteId)}`;
}
