import { migrateStoredTab, type Tab } from '@livedocuments/document';
import { createTabRows, type StoredTabRow } from '@liveworkspace/api-core/tab-row';
import type { TabDTO, TabSummaryDTO } from './types';

// A `tabs` row as this app's store reads it, and its two mappers to the wire shapes (@liveworkspace/api-core/tab-row).
export type TabRow = StoredTabRow & { document_id: string };

const rows = createTabRows({
  itemOf: (row: TabRow) => ({ documentId: row.document_id }),
  migrateStoredTab: (body: Omit<Tab, 'id' | 'name'>) => migrateStoredTab(body),
  folderColours: true,
  namesFiles: true,
  summaryFields: () => ({}),
});

export const rowToTab = (row: TabRow): TabDTO => rows.rowToTab(row);
export const rowToTabSummary = (row: TabRow): TabSummaryDTO => rows.rowToTabSummary(row);
