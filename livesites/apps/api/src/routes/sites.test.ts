import { describeItemRoute, itemRoute } from '@liveworkspace/api-core/testing/item-route-suite';
import { cpuBudgetMs, cpuNowMs } from '@liveworkspace/vitest-config/cpu-time';
import { describe, expect, it } from 'vitest';

import { sqliteD1, testShareLink, type SqliteD1 } from '../test-sqlite-d1';
import type { SiteGrant } from '../index-service';
import { makeTestRouteContext } from './test-route-context';
import { handleSites } from './sites';

const route = {
  item: 'site',
  sqliteD1,
  makeTestRouteContext,
  handleItems: handleSites,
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
  tabKind: 'pages',
  trashedGrants: true,
  unnamedOwnerStarts: false,
});

const { call, seeded } = itemRoute(route);

// /api/sites/<id> on the index's grants (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Grants"): a site answers
// whoever holds a grant on it, as the grant says (level, tab), and answers anyone else as missing. Real SQLite
// (test-sqlite-d1.ts), whose stand-in index grants as the real one does: the owner and the site's team edit, a
// share link grants its level on its tab.

describe('a site in the Trash', () => {
  it('answers its owner and team 410 site_trashed on every read and write, writing nothing', async () => {
    const db = await seeded();
    const grant: SiteGrant = {
      item: 'P',
      level: 'edit',
      tab: null,
      sub: 'owner',
      team: null,
      exp: Math.floor(Date.now() / 1000) + 600,
      shareCode: null,
      token: 'g',
      trashed: true,
    };
    const read = await call(db, 'GET', '/api/sites/P', { grant });
    expect(read.status).toBe(410);
    expect(await read.json()).toEqual({ error: 'site_trashed' });
    const writes: [string, string, unknown][] = [
      ['PUT', '/api/sites/P/tabs/t1/name', { name: 'Gone' }],
      ['PUT', '/api/sites/P', { name: 'Renamed' }],
    ];
    for (const [method, path, body] of writes)
      expect((await call(db, method, path, { grant, body })).status).toBe(410);
    expect(db.sql.prepare("SELECT name FROM site WHERE id = 'P'").get()).toEqual({
      name: 'Roadmap',
    });
  });
});

describe('a tab-scoped visitor', () => {
  const visitor = { owner: 'visitor-1', headers: { 'X-Share-Code': 'SCOPED23' } };

  it('is told 404 by every Editor door on another tab, as on a read (no existence leak)', async () => {
    const db = await seeded();
    testShareLink(db, 'P', 'SCOPED23', 'edit', 'never', 't2');
    const doors: [string, string, unknown][] = [
      ['PUT', '/api/sites/P/tabs/t1/name', { name: 'Mine' }],
      ['POST', '/api/sites/P/tabs/t1/changesets', { ops: [] }],
      ['POST', '/api/sites/P/tabs/t1/pages', { changes: [] }],
      ['DELETE', '/api/sites/P/tabs/t1', undefined],
    ];
    for (const [method, path, body] of doors) {
      const res = await call(db, method, path, { ...visitor, ...(body ? { body } : {}) });
      expect(res.status, `${method} ${path}`).toBe(404);
    }
    // A View link on every tab is still refused the write: 403.
    testShareLink(db, 'P', 'VIEW2345', 'view');
    const viewer = { owner: 'guest_v', headers: { 'X-Share-Code': 'VIEW2345' } };
    for (const [method, path, body] of doors) {
      const res = await call(db, method, path, { ...viewer, ...(body ? { body } : {}) });
      expect(res.status, `${method} ${path}`).toBe(403);
    }
  });
});
