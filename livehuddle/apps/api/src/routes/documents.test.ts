import { describeItemRoute } from '@liveworkspace/api-core/testing/item-route-suite';
import { cpuBudgetMs, cpuNowMs } from '@liveworkspace/vitest-config/cpu-time';
import { describeItemDeckRoute } from '@liveworkspace/api-core/testing/item-deck-route-suite';
import { beforeEach, vi } from 'vitest';

import { sqliteD1, testShareLink, testTrash, type SqliteD1 } from '../test-sqlite-d1';

// The index as these doors call it: the canvas's share links (a deleted tab's go with it), and the list.
const { index } = vi.hoisted(() => ({
  index: {
    links: [] as { code: string; tabId: string | null }[],
    revoked: [] as string[],
    items: [] as Record<string, unknown>[],
  },
}));
vi.mock('../index-service', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../index-service')>()),
  indexFor: () => ({
    listShareLinks: async () => ({ links: index.links, passwordSet: false }),
    revokeShareLink: async (code: string) => void index.revoked.push(code),
    listItems: async () => ({ items: index.items, nextCursor: null }),
  }),
}));

import { makeTestRouteContext } from './test-route-context';
import { handleDocuments } from './documents';
import { handleDocumentList } from './document-index-routes';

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
  ) => testShareLink(db, item, code, level, tabId),
  shape: 'signpost',
};

describeItemRoute({
  cpu: { cpuBudgetMs, cpuNowMs },
  ...route,
  tabKind: 'workshop',
  trashedGrants: false,
  unnamedOwnerStarts: true,
});

describeItemDeckRoute({
  ...route,
  app: 'livehuddle',
  testTrash,
  handleItemList: handleDocumentList,
  index,
});

// /api/documents/<id> on the index's grants (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Grants"): a document answers
// whoever holds a grant on it, as the grant says (level, tab), and answers anyone else as missing. Real SQLite
// (test-sqlite-d1.ts), whose stand-in index grants as the real one does: the owner and the document's team edit, a
// share link grants its level on its tab.

beforeEach(() => {
  index.links = [];
  index.revoked = [];
  index.items = [];
});
