import { describeItemRoute } from '@liveworkspace/api-core/testing/item-route-suite';
import { cpuBudgetMs, cpuNowMs } from '@liveworkspace/vitest-config/cpu-time';

import { sqliteD1, testShareLink, type SqliteD1 } from '../test-sqlite-d1';

import { makeTestRouteContext } from './test-route-context';
import { handleDocuments } from './documents';

const route = {
  item: 'document',
  sqliteD1,
  makeTestRouteContext,
  handleItems: handleDocuments,
  shareLink: (
    db: SqliteD1,
    item: string,
    code: string,
    level: 'view' | 'participate' | 'edit',
    tabId?: string,
  ) => testShareLink(db, item, code, level, 'never', tabId),
  shape: 'square',
};

describeItemRoute({
  cpu: { cpuBudgetMs, cpuNowMs },
  ...route,
  tabKind: null,
  trashedGrants: true,
  unnamedOwnerStarts: false,
});

// /api/documents/<id> on the index's grants (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Grants"): a document answers
// whoever holds a grant on it, as the grant says (level, tab), and answers anyone else as missing. Real SQLite
// (test-sqlite-d1.ts), whose stand-in index grants as the real one does: the owner and the document's team edit, a
// share link grants its level on its tab.
