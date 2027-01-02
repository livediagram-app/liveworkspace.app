// What a choice of apps comes to (liveworkspace/docs/specs/004-index/one-explorer.md "Which Apps, by category"). The
// choice is always a list of apps, as the address names them; a category is only a way to tick several.

import type { App } from '@liveworkspace/index-client';
import { appsByCategory, type AppCategory, type AppSite } from '@liveworkspace/sites';

export const appOf = (site: AppSite): App => site.name as App;

/** `next` as the Explorer keeps it: in the list's order, so the address reads the same whichever was ticked first, and
 *  null (All Apps) for none or every one. */
export function scopeOf(sites: readonly AppSite[], next: readonly App[]): readonly App[] | null {
  const ordered = sites.map(appOf).filter((app) => next.includes(app));
  return ordered.length === 0 || ordered.length === sites.length ? null : ordered;
}

export const tickedIn = (apps: readonly AppSite[], chosen: readonly App[]): number =>
  apps.filter((site) => chosen.includes(appOf(site))).length;

/** The category whose apps are exactly the ones chosen, if there is one. */
export function categoryOf(
  sites: readonly AppSite[],
  chosen: readonly App[],
): AppCategory<AppSite> | null {
  return (
    appsByCategory(sites).find(
      ({ apps }) => apps.length === chosen.length && tickedIn(apps, chosen) === apps.length,
    ) ?? null
  );
}

/** The choice with one app ticked or cleared. */
export const toggleApp = (chosen: readonly App[], app: App): readonly App[] =>
  chosen.includes(app) ? chosen.filter((a) => a !== app) : [...chosen, app];

/** The choice with every one of a category's apps ticked, or all cleared when they all were. */
export function toggleCategory(
  chosen: readonly App[],
  { apps }: Pick<AppCategory<AppSite>, 'apps'>,
): readonly App[] {
  const mine = apps.map(appOf);
  const rest = chosen.filter((app) => !mine.includes(app));
  return tickedIn(apps, chosen) === apps.length ? rest : [...rest, ...mine];
}

/** The category the panel opens on: the first with something ticked, else the one of the app the person came from, else
 *  the first. */
export function openingCategory(
  sites: readonly AppSite[],
  chosen: readonly App[],
  from: App | null,
): string {
  const groups = appsByCategory(sites);
  const first =
    groups.find(({ apps }) => tickedIn(apps, chosen) > 0) ??
    groups.find(({ apps }) => apps.some((site) => appOf(site) === from)) ??
    groups[0];
  return first?.id ?? '';
}
