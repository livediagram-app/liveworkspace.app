import { describeItemRoute, itemRoute } from '@liveworkspace/api-core/testing/item-route-suite';
import { cpuBudgetMs, cpuNowMs } from '@liveworkspace/vitest-config/cpu-time';
import { describe, expect, it } from 'vitest';

import { sqliteD1, testShareLink, type SqliteD1 } from '../test-sqlite-d1';

import { makeTestRouteContext } from './test-route-context';
import { handleProjects } from './projects';

const route = {
  item: 'project',
  store: 'plan',
  sqliteD1,
  makeTestRouteContext,
  handleItems: handleProjects,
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
  tabKind: 'diagram',
  trashedGrants: true,
  unnamedOwnerStarts: false,
});

const { box, call, seeded } = itemRoute(route);

// /api/projects/<id> on the index's grants (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Grants"): a plan answers
// whoever holds a grant on it, as the grant says (level, tab), and answers anyone else as missing. Real SQLite
// (test-sqlite-d1.ts), whose stand-in index grants as the real one does: the owner and the plan's team edit, a
// share link grants its level on its tab.

describe('a tab-scoped visitor', () => {
  const visitor = { owner: 'visitor-1', headers: { 'X-Share-Code': 'SCOPED23' } };

  it('is told 404 by every Editor door on another tab, as on a read (no existence leak)', async () => {
    const db = await seeded();
    testShareLink(db, 'P', 'SCOPED23', 'edit', 'never', 't2');
    const doors: [string, string, unknown][] = [
      ['PUT', '/api/projects/P/tabs/t1/name', { name: 'Mine' }],
      ['POST', '/api/projects/P/tabs/t1/form', { form: null }],
      ['POST', '/api/projects/P/tabs/t1/changesets', { ops: [] }],
      ['DELETE', '/api/projects/P/tabs/t1', undefined],
    ];
    for (const [method, path, body] of doors) {
      const res = await call(db, method, path, { ...visitor, ...(body ? { body } : {}) });
      expect(res.status, `${method} ${path}`).toBe(404);
    }
    // A View link on every tab is still refused the write: 403.
    testShareLink(db, 'P', 'VIEW2345', 'view');
    const viewer = { owner: 'guest_v', headers: { 'X-Share-Code': 'VIEW2345' } };
    const rename = await call(db, 'PUT', '/api/projects/P/tabs/t1/name', {
      ...viewer,
      body: { name: 'Mine' },
    });
    expect(rename.status).toBe(403);
  });
});

describe('the tabs alone', () => {
  type Tabs = { tabs: { id: string; name: string; kind: string | null }[] };

  it('names each tab and its kind, in order, without its content', async () => {
    const db = sqliteD1();
    expect(
      (
        await call(db, 'POST', '/api/projects', {
          body: {
            id: 'P',
            name: 'Roadmap',
            tabs: [
              { id: 't1', name: 'Pricing', elements: [box('a')] },
              { id: 't2', name: 'Sprint', kind: 'board', elements: [] },
              { id: 't3', name: 'Budget', kind: 'sheet', elements: [] },
            ],
          },
        })
      ).status,
    ).toBe(201);
    const res = await call(db, 'GET', '/api/projects/P/tabs');
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('private, no-store');
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe('*');
    const text = await res.text();
    expect(JSON.parse(text) as Tabs).toEqual({
      tabs: [
        { id: 't1', name: 'Pricing', kind: 'diagram' },
        { id: 't2', name: 'Sprint', kind: 'board' },
        { id: 't3', name: 'Budget', kind: 'sheet' },
      ],
    });
    // The tabs' content never leaves.
    expect(text).not.toContain('elements');
  });
});
