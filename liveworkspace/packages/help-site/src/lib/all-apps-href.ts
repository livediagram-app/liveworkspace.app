// An article's link to an app's own page, as All Apps shows it (liveworkspace/docs/specs/017-help/help-centre.md
// "An app's own pages, from All Apps"). Articles link `/new`, `/offline` and `/home` by path, which each app's
// address serves; www.liveworkspace.app serves none of them, so there each was a 404. On All Apps the link goes to
// the Explorer's page for it instead. Any other link is unchanged.

/** The app pages an article links by path, each with the Explorer page liveworkspace.app shows for it. */
export const APP_PAGE_ON_ALL_APPS: Readonly<Record<string, string>> = {
  '/new': '/explorer',
  '/offline': '/explorer/offline',
  '/home': '/explorer/home',
};

/** `href` as an article on All Apps links it: an app's own page moved to the Explorer's, its query and fragment
 *  dropped with it (they were the app's), anything else as written. */
export function allAppsHref(href: string): string {
  const path = href.replace(/[?#].*$/, '').replace(/(.)\/$/, '$1');
  return APP_PAGE_ON_ALL_APPS[path] ?? href;
}
