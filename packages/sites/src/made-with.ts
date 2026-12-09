import { APP_SITES, type SiteId } from './index';

// The "Made with <app>" link's address (liveworkspace/docs/specs/022-interface-design/made-with.md): the app's
// marketing site, tagged so the visit is counted as one the badge brought. Every app's public pages, share views and
// embeds draw the badge (`MadeWith` in @liveworkspace/ui), and liveknowledge's published sites write it into their
// HTML, so the tags are spelled once, here.

/** The tags every badge's link carries; `utm_campaign` is the app's name. */
export const MADE_WITH_UTM = { source: 'made-with', medium: 'badge' } as const;

/** `base` (a marketing site's address) with the badge's tags for `campaign` (the app's name). */
export function madeWithHref(base: string, campaign: string): string {
  const url = new URL(base);
  url.searchParams.set('utm_source', MADE_WITH_UTM.source);
  url.searchParams.set('utm_medium', MADE_WITH_UTM.medium);
  url.searchParams.set('utm_campaign', campaign);
  return url.toString();
}

/** The badge's link for an app: its marketing site (the local one on a dev server, as `APP_SITES` has it), tagged. */
export function madeWithUrl(id: SiteId): string {
  const site = APP_SITES.find((s) => s.id === id);
  if (!site) throw new Error(`No app site ${id}`);
  return madeWithHref(site.url, site.name);
}
