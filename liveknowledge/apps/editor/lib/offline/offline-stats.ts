import type { DocumentStats } from '@liveknowledge/api-schema';
import { tabStatsOf, type Tab } from '@liveknowledge/document';
import { createOfflineStats } from '@liveworkspace/workbench/lib/offline/offline-stats';

// What the Explorer's Details view shows for a document saved only in this browser
// (docs/specs/013-workspace/explorer-details-view.md): its tabs counted with the api's own rule.
export const offlineDocumentStats: (rec: {
  id: string;
  savedAt: number;
  tabs: Tab[];
}) => DocumentStats | null = createOfflineStats(
  (body: Omit<Tab, 'id' | 'name'>, json) => tabStatsOf(body, json),
  null,
);
