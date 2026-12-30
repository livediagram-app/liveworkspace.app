// The shared stored-tab and element-link migrations (@liveworkspace/design-model), over what a site's tab stores.
import {
  createLinkMigration,
  createStoredTabMigration,
  migrateIncomingElements as migrateIncoming,
} from '@liveworkspace/design-model';
import type { Element } from './element-types';
import { parseSite } from './site/parse';
import { defaultSiteTheme } from './site/presets';

export const { upgradeLegacyLinks, downgradeLinks } = createLinkMigration('site', 'siteId');

// A tab's site (docs/specs/030-site/site-model.md "Limits"), read defensively; an unreadable one is dropped.
function settleSite<T>(tab: T): T {
  const raw = (tab as { site?: unknown }).site;
  if (raw === undefined) return tab;
  const site = parseSite(raw, defaultSiteTheme());
  if (site) return { ...tab, site };
  const { site: _gone, ...rest } = tab as T & { site?: unknown };
  return rest as T;
}

export const { migrateStoredTab, migrateIncomingTab } = createStoredTabMigration({
  upgradeLegacyLinks,
  settle: settleSite,
});

export const migrateIncomingElements = migrateIncoming<Element>;
