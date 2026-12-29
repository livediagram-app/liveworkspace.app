import type { Site } from '@livesites/design/site';

/** What stands in the tab's place in an open site's browser tab title (docs/specs/007-editor/new-site-route.md "The
 *  tab title"): Preview while previewing, else the open page's title (the first page when none is open yet, Untitled
 *  Page for a blank title), else null while the site has no pages. A site is one tab, so its pages are its structure
 *  and the tab's own name (the site's first name, which a rename never follows) is never shown. */
export function siteTabTitlePart(
  site: Pick<Site, 'pages'> | null | undefined,
  openPageId: string | null | undefined,
  preview: boolean,
): string | null {
  if (preview) return 'Preview';
  const pages = site?.pages;
  const open = pages?.find((p) => p.id === openPageId) ?? pages?.[0];
  if (!open) return null;
  return open.title.trim() || 'Untitled Page';
}
