// Every app's addresses, from wherever the page is (liveworkspace/docs/specs/010-site/site.md "The Explorer"): an item, a
// share link and New, from the sites registry's APP_ITEMS. Apart from host.ts so that a page which opens an item (a
// project kit's run) loads these and not the Explorer's host.

import { placeHash, type ItemHref, type Placement, type ShareUrl } from '@liveworkspace/explorer';
import type { App } from '@liveworkspace/index-client';
import { APP_ITEMS, siteOfApp, siteUrlHere } from '@liveworkspace/sites';
import { appOrigin } from './page-app';

// Where the person works on an item: on an app's own address, that app's own origin (the page's), so its links stay
// there; anywhere else, the app's site.
const appUrl = (app: App) => appOrigin(app);
// What is handed to other people (a share link): the app's own site, its staging one from a staging page.
const publicUrl = (app: App) => siteUrlHere(siteOfApp(app));

/** An item, in its own app: its share code when the person reaches it through a link, and the place an Inbox row
 *  points at (`#t=<tab>&el=<element>&open=…`, or a card's `&item=`: the editors' deep link, `placeHash`). */
export const itemHref: ItemHref = (item, at) => {
  const query = item.sharedVia ? `?s=${encodeURIComponent(item.sharedVia)}` : '';
  return `${appItemHref(item.app, item.id)}${query}${placeHash(at)}`;
};

/** An item of the person's own, in its app, by its id alone (a project kit's part). */
export const appItemHref = (app: App, id: string): string =>
  `${appUrl(app)}${APP_ITEMS[app].itemPath}${encodeURIComponent(id)}`;

/** A share link opens in the item's app, at the address whose page head names the item. */
export const shareUrl: ShareUrl = (link, item) =>
  `${publicUrl(item.app)}${APP_ITEMS[item.app].sharePath}${encodeURIComponent(link.code)}`;

/** New: the app's own New flow, filed where the person pressed it. `variant` is one of the app's other ways to make its
 *  kind (APP_CREATE_VARIANTS): livehuddle's 'meeting', its Start a Meeting (`?as=meeting`). */
export function newItemHref(app: App, placement: Placement | null, variant?: string): string {
  const params = new URLSearchParams();
  if (variant) params.set('as', variant);
  if (placement?.folderId) params.set('folder', placement.folderId);
  if (placement?.teamId) params.set('team', placement.teamId);
  const query = params.toString();
  return `${appUrl(app)}${APP_ITEMS[app].newPath}${query ? `?${query}` : ''}`;
}

/** A kind of work on Home's hero: the app's New flow with its start query (`?category=`, workKindQuery), in that app,
 *  where its start opens on that category before anything is made. */
export function startHref(app: App, query: string): string {
  return `${appUrl(app)}${APP_ITEMS[app].newPath}?${query}`;
}
