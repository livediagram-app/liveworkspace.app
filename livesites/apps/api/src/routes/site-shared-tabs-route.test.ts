import { describe, expect, it } from 'vitest';
import type { DatabaseSync } from 'node:sqlite';
import { sqliteD1, type SqliteD1 } from '../test-sqlite-d1';
import { makeTestRouteContext } from './test-route-context';
import { handleSites } from './sites';

// GET /api/sites/:id/shared-tabs: what the delete and Take Offline
// confirmations say about tabs that stay behind
// (docs/specs/006-site/tab-site-many-to-many.md, "Shared-tab notice").
// Answered for exactly the callers who may delete the site.

const T0 = 1_700_000_000_000;

function row(sql: DatabaseSync, table: string, values: Record<string, string | number | null>) {
  const cols = Object.keys(values);
  sql
    .prepare(`INSERT INTO ${table} (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`)
    .run(...Object.values(values));
}

function liveDoc(sql: DatabaseSync, id: string, ownerId = 'owner', teamId: string | null = null) {
  row(sql, 'test_sites', {
    id,
    owner_id: ownerId,
    name: id,
    team_id: teamId,
    saved_at: T0,
    created_at: T0,
  });
}

function tabIn(sql: DatabaseSync, tabId: string, ...siteIds: string[]) {
  row(sql, 'tabs', { id: tabId, name: tabId, data: '{"elements":[]}', updated_at: T0 });
  siteIds.forEach((d, i) =>
    row(sql, 'site_tabs', { site_id: d, tab_id: tabId, order_index: i, added_at: T0 }),
  );
}

// The other sites a tab of A's is shared with, as A's room lists them (site-room/tab-shares.ts).
function sharedWith(sql: DatabaseSync, tabId: string, ...siteIds: string[]) {
  for (const d of siteIds) row(sql, 'tab_shares', { tab_id: tabId, item_id: d });
}

function get(db: SqliteD1, opts: Parameters<typeof makeTestRouteContext>[2] = {}) {
  return handleSites(
    makeTestRouteContext('GET', '/api/sites/A/shared-tabs', { env: db.env, ...opts }),
  );
}

describe('GET /api/sites/:id/shared-tabs', () => {
  it('counts the tabs also in other sites, and those sites', async () => {
    const db = sqliteD1();
    for (const id of ['A', 'B', 'C']) liveDoc(db.sql, id);
    tabIn(db.sql, 'glossary', 'A');
    sharedWith(db.sql, 'glossary', 'B');
    tabIn(db.sql, 'timeline', 'A');
    sharedWith(db.sql, 'timeline', 'B', 'C');
    tabIn(db.sql, 'solo', 'A');

    const res = await get(db, { owner: 'owner' });

    expect(res?.status).toBe(200);
    expect(await res.json()).toEqual({ sharedTabs: { tabs: 2, sites: 2 } });
  });

  it('answers zero for a site that shares nothing', async () => {
    const db = sqliteD1();
    liveDoc(db.sql, 'A');
    tabIn(db.sql, 'solo', 'A');

    const res = await get(db, { owner: 'owner' });

    expect(await res.json()).toEqual({ sharedTabs: { tabs: 0, sites: 0 } });
  });

  it('answers a joined teammate, who may delete a team site', async () => {
    const db = sqliteD1();
    liveDoc(db.sql, 'A', 'user_alice', 'team');

    const res = await get(db, {
      owner: 'user_bob',
      accountUserId: 'user_bob',
      teams: [{ id: 'team', name: 'Team', role: 'member' }],
    });

    expect(res?.status).toBe(200);
  });

  it('refuses anyone who may not delete it', async () => {
    const db = sqliteD1();
    liveDoc(db.sql, 'A');

    expect((await get(db, { owner: 'stranger' }))?.status).toBe(403);
    expect((await get(db))?.status).toBe(400);
  });

  it('answers a missing design as one the caller may not edit (no existence leak)', async () => {
    const db = sqliteD1();

    expect((await get(db, { owner: 'owner' }))?.status).toBe(403);
  });
});
