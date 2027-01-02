import type { SiteStats } from '@livesites/api-schema';
import { tabStatsOf, type Tab } from '@livesites/design';
import { createOfflineStats } from '@liveworkspace/workbench/lib/offline/offline-stats';

// What the Explorer's Details view shows for a site saved only in this browser
// (docs/specs/013-workspace/explorer-details-view.md): its tabs counted with the api's own rule, and the first tab's mode.
export const offlineSiteStats: (rec: {
  id: string;
  savedAt: number;
  tabs: Tab[];
}) => SiteStats | null = createOfflineStats(
  (body: Omit<Tab, 'id' | 'name'>, json) => tabStatsOf(body, json),
  (first) => ({ mode: tabStatsOf(first, '').mode }),
);
