import type { ProjectStats } from '@liveplanner/api-schema';
import { tabStatsOf, type Tab } from '@liveplanner/project';
import { createOfflineStats } from '@liveworkspace/workbench/lib/offline/offline-stats';

// What the Explorer's Details view shows for a project saved only in this browser
// (docs/specs/013-workspace/explorer-details-view.md): its tabs counted with the api's own rule, and the first tab's mode.
export const offlineProjectStats: (rec: {
  id: string;
  savedAt: number;
  tabs: Tab[];
}) => ProjectStats | null = createOfflineStats(
  (body: Omit<Tab, 'id' | 'name'>, json) => tabStatsOf(body, json),
  (first) => ({ mode: tabStatsOf(first, '').mode }),
);
