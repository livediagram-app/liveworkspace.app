import {
  migrateStoredTab,
  parseTabIcon,
  parseTabLabels,
  parseTabParent,
  type Tab,
} from '@liveknowledge/document';
import { parseKnowledgeFields } from '@liveknowledge/knowledge';
import { createTabRows, type StoredTabRow } from '@liveworkspace/api-core/tab-row';
import type { TabDTO, TabSummaryDTO } from './types';

// A `tabs` row as this app's store reads it, and its two mappers to the wire shapes (@liveworkspace/api-core/tab-row).
export type TabRow = StoredTabRow & {
  document_id: string;
  // The page this one sits under (docs/specs/030-knowledgebase/knowledgebases-and-pages.md "The page tree"), read out
  // of the body by the outline alone (`json_extract(data, '$.parent')`), so the tree draws from the summaries. Read
  // sites that do not select it leave it undefined.
  parent?: unknown;
  // The page's knowledge fields (docs/specs/030-knowledgebase/verification.md "The fields"), read out of the body by
  // the outline alone (`json_extract(data, '$.knowledge')`, JSON text), so the page tree shows each page's verified
  // state from the summaries, with no read per row. Read sites that do not select it leave it undefined.
  knowledge?: unknown;
  // The page's icon (docs/specs/030-knowledgebase/page-surface.md "The page icon"), read out of the body by the
  // outline alone (`json_extract(data, '$.icon')`, JSON text), so the page tree shows each page's icon from the
  // summaries. Read sites that do not select it leave it undefined.
  icon?: unknown;
  // The page's labels' ids (docs/specs/030-knowledgebase/page-surface.md "Page labels"), read out of the body by the
  // outline alone (`json_extract(data, '$.labels')`, JSON text), so the tree filters and a search scopes from the
  // summaries. Read sites that do not select it leave it undefined.
  labels?: unknown;
};

// The parent a row carries: absent at the top level, and for anything stored there that is not an id.
function parentField(row: TabRow) {
  const parent = parseTabParent(row.parent);
  return parent === undefined ? {} : { parent };
}

// The knowledge fields a row carries: absent for a page with none, and for anything stored there that is not them.
function knowledgeField(row: TabRow) {
  if (typeof row.knowledge !== 'string') return {};
  try {
    const knowledge = parseKnowledgeFields(JSON.parse(row.knowledge));
    return Object.keys(knowledge).length > 0 ? { knowledge } : {};
  } catch {
    return {};
  }
}

// The icon a row carries: absent for a page with none, and for anything stored there that is not one.
function iconField(row: TabRow) {
  if (typeof row.icon !== 'string') return {};
  try {
    const icon = parseTabIcon(JSON.parse(row.icon));
    return icon ? { icon } : {};
  } catch {
    return {};
  }
}

// The labels a row carries: absent for a page with none, and for anything stored there that is not them.
function labelsField(row: TabRow) {
  if (typeof row.labels !== 'string') return {};
  try {
    const labels = parseTabLabels(JSON.parse(row.labels));
    return labels.length > 0 ? { labels } : {};
  } catch {
    return {};
  }
}

const rows = createTabRows({
  itemOf: (row: TabRow) => ({ documentId: row.document_id }),
  migrateStoredTab: (body: Omit<Tab, 'id' | 'name'>) => migrateStoredTab(body),
  folderColours: false,
  namesFiles: false,
  summaryFields: (row: TabRow) => ({
    ...parentField(row),
    ...knowledgeField(row),
    ...iconField(row),
    ...labelsField(row),
  }),
});

export const rowToTab = (row: TabRow): TabDTO => rows.rowToTab(row);
export const rowToTabSummary = (row: TabRow): TabSummaryDTO => rows.rowToTabSummary(row);
