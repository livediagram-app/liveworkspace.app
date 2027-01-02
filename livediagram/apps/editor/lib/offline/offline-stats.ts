import type { DocumentStats } from '@livediagram/api-schema';
import { tabStatsOf, type Tab } from '@livediagram/document';
import { createOfflineStats } from '@liveworkspace/workbench/lib/offline/offline-stats';

// What the Explorer's Details view shows for a document saved only in this browser
// (docs/specs/013-workspace/explorer-details-view.md): its tabs counted with the api's own rule, and the first tab's mode.
export const offlineDocumentStats: (rec: {
  id: string;
  savedAt: number;
  tabs: Tab[];
}) => DocumentStats | null = createOfflineStats(
  (body: Omit<Tab, 'id' | 'name'>, json) => tabStatsOf(body, json),
  (first) => ({ mode: tabStatsOf(first, '').mode }),
);
