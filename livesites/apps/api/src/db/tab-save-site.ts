// What a tab save needs of its site (docs/specs/015-api/api.md "Tab save"): the site's own row and next tab place
// from its store, nothing from elsewhere. It runs on every autosave.

import type { SiteDTO, SiteEnv } from '../types';
import { readSiteMeta } from '../site-room/site-content';

export type TabSaveSite = Pick<SiteDTO, 'id' | 'ownerId' | 'teamId' | 'name' | 'createdAt'> & {
  // Where a new tab lands: one past the highest place held (docs/specs/006-site/per-tab-storage.md
  // "New tabs and the tab order"). Not the count: after a tab leaves the middle, the count is the last tab's own
  // place.
  nextOrderIndex: number;
};

// Runs inside the site's Durable Object. Null for a site never started.
export async function getSiteForSave(env: SiteEnv, id: string): Promise<TabSaveSite | null> {
  // Both reads start before either is awaited; the place is its own async step so a throw while preparing it
  // rejects with the meta read settled, never leaving that one unhandled.
  const nextPlace = async () =>
    env.SITE_DB.prepare(
      'SELECT COALESCE(MAX(order_index) + 1, 0) AS n FROM site_tabs WHERE site_id = ?',
    )
      .bind(id)
      .first<{ n: number }>();
  const [meta, next] = await Promise.all([readSiteMeta(env, id), nextPlace()]);
  if (!meta) return null;
  return {
    id,
    ownerId: meta.ownerId,
    teamId: meta.teamId,
    name: meta.name,
    createdAt: meta.createdAt,
    nextOrderIndex: next?.n ?? 0,
  };
}
