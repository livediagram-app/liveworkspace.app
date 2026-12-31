// A tab shared between sites (docs/specs/006-site/tab-site-many-to-many.md), with each site's content in
// its own Durable Object (docs/specs/015-api/api.md "Storage"). The mechanism is @liveworkspace/index-app's
// (tab-shares.ts): every holder keeps its own copy under the same tab id, a write is sent to the others from a
// trigger-filled outbox, and the later write wins. This is livesites's part of it: how a tab taken in is stored,
// what a body keeps beside it, and the images a body may carry.

import { createTabShares, indexScopeLookup } from '@liveworkspace/index-app';
import type { SharedTabsSummary } from '@livesites/api-schema';
import { drawnCount, drawnCountOfData, type Tab } from '@livesites/design';
import { tabImageRefIdsFromData } from '../db/site-image-refs';
import { imageRefReplaceStatements } from '../db/image-refs';
import { componentRefReplaceFromData } from '../db/components';
import { servableImageIds } from '../db/image-grants';
import { tabStatsOfData, tabStatsStatement } from '../db/tab-stats';
import { tabWriteStatements } from '../db/tabs';
import { sharedSourceStatements, sourcesMayBeGone } from '../connected/source-people';
import type { SiteEnv } from '../types';
import { sharedTabComponents, takeSharedTabComponents } from './component-share';
import { indexAppClient } from '../index-service';

export type { ShareAnswer, ShareMessage, SharedTabCopy } from '@liveworkspace/index-app';

type ShareExtra = { images?: unknown; components?: unknown };

export const siteShares = createTabShares<SiteEnv>({
  db: (env) => env.SITE_DB,
  linkTable: 'site_tabs',
  itemColumn: 'site_id',
  // A holder is sent the tab only while it is in this item's scope, as the index has it now (@liveworkspace/index-app
  // tab-share-scopes.ts): the same team, or the same person's own items.
  scopes: (env) => indexScopeLookup(indexAppClient(env)),
  // A tab taken in is stored as any new tab is: body, place, stats, image references, saved time.
  insertTab: (env, siteId, tab, orderIndex) => [
    ...tabWriteStatements(
      env,
      siteId,
      { ...(JSON.parse(tab.data) as Omit<Tab, 'id' | 'name'>), id: tab.id, name: tab.name },
      orderIndex,
      { advance: true },
    ),
    ...sharedSourceStatements(env.SITE_DB, tab.data, Date.now()),
  ],
  // A later body keeps what a local write keeps beside it.
  bodyTaken: (env, siteId, tab, now) => {
    const { stats } = tabStatsOfData(tab.data);
    return [
      env.SITE_DB.prepare('UPDATE tabs SET element_count = ? WHERE id = ?').bind(
        drawnCountOfData(tab.data, drawnCount),
        tab.id,
      ),
      tabStatsStatement(env, tab.id, stats, now),
      ...imageRefReplaceStatements(env, tab.id, tabImageRefIdsFromData(tab.data)),
      ...componentRefReplaceFromData(env, tab.id, tab.data),
      ...sharedSourceStatements(env.SITE_DB, tab.data, now),
      sourcesMayBeGone(env.SITE_DB, tab.data, now),
      env.SITE_DB.prepare('UPDATE site SET saved_at = ? WHERE id = ?').bind(now, siteId),
    ];
  },
  // What travels with the body, as with a copy:
  // - the images it places that the sending design may serve, granted to the holder taking it in
  //   (docs/specs/009-elements/images.md "Placement grants"), so an id pasted in reaches no image its sender could
  //   not show;
  // - the mains its instances use (component-share.ts), each upserted where the holder's copy is older or absent.
  extra: {
    read: async (env, siteId, tab) => {
      const out: ShareExtra = {};
      const placed = tabImageRefIdsFromData(tab.data);
      if (placed.length > 0) {
        const images = [...(await servableImageIds(env, siteId, placed))];
        if (images.length > 0) out.images = images;
      }
      const components = await sharedTabComponents(env, tab.data);
      if (components.length > 0) out.components = components;
      return out.images || out.components ? out : undefined;
    },
    apply: async (env, _siteId, tab, extra, now) => {
      const { images, components } = extra as ShareExtra;
      const statements: D1PreparedStatement[] = [
        ...takeSharedTabComponents(env, tab.data, components),
      ];
      const placed = new Set(tabImageRefIdsFromData(tab.data));
      const granted = (Array.isArray(images) ? images : []).filter(
        (id): id is string => typeof id === 'string' && placed.has(id),
      );
      if (granted.length > 0) {
        statements.push(
          env.SITE_DB.prepare(
            'INSERT OR IGNORE INTO image_grants (image_id, created_at) SELECT value, ? FROM json_each(?)',
          ).bind(now, JSON.stringify(granted)),
        );
      }
      return statements;
    },
  },
});

// How many of the site's tabs are shared with other sites, and with how many sites: what taking it offline
// leaves in those (the "Shared-tab notice").
export async function sharedTabsSummary(env: SiteEnv, siteId: string): Promise<SharedTabsSummary> {
  const { tabs, items } = await siteShares.count(env, siteId);
  return { tabs, sites: items };
}
