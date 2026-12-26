import { describe, expect, it, vi } from 'vitest';
import { sqliteD1, type SqliteD1 } from '../test-sqlite-d1';

// The index as the delete calls it: the document's share links, and the ones it revokes.
const { index } = vi.hoisted(() => ({
  index: { links: [] as { code: string; tabId: string | null }[], revoked: [] as string[] },
}));
vi.mock('../index-service', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../index-service')>()),
  indexFor: () => ({
    listShareLinks: async () => ({ links: index.links, passwordSet: false }),
    revokeShareLink: async (code: string) => void index.revoked.push(code),
  }),
}));

import { makeTestRouteContext } from './test-route-context';
import { handleDocuments } from './documents';

// A token may not delete a document's last tab (docs/specs/015-api/mcp-server.md). The count was read before the
// gates' awaits, so two token deletes sent at once each saw two tabs and together left the document with none.

type Opts = Parameters<typeof makeTestRouteContext>[2];
const call = (db: SqliteD1, method: string, path: string, opts: Opts = {}) =>
  handleDocuments(makeTestRouteContext(method, path, { env: db.env, owner: 'owner', ...opts }));

async function twoTabs(): Promise<SqliteD1> {
  const db = sqliteD1();
  const res = await call(db, 'POST', '/api/documents', {
    body: {
      id: 'P',
      name: 'Roadmap',
      tabs: [
        { id: 't1', name: 'One', elements: [] },
        { id: 't2', name: 'Two', elements: [] },
      ],
    },
  });
  expect(res.status).toBe(201);
  return db;
}
const tabsLeft = (db: SqliteD1) =>
  (
    db.sql.prepare("SELECT COUNT(*) AS n FROM document_tabs WHERE document_id = 'P'").get() as {
      n: number;
    }
  ).n;

describe('two token deletes at once', () => {
  it('keep the last tab: one deletes, the other is refused', async () => {
    const db = await twoTabs();
    const token = { token: { id: 'tok' } };
    const [a, b] = await Promise.all([
      call(db, 'DELETE', '/api/documents/P/tabs/t1', token),
      call(db, 'DELETE', '/api/documents/P/tabs/t2', token),
    ]);
    expect([a.status, b.status].sort()).toEqual([204, 409]);
    expect(tabsLeft(db)).toBe(1);
    // The refused tab keeps its body.
    expect(db.sql.prepare('SELECT COUNT(*) AS n FROM tabs').get()).toEqual({ n: 1 });
  });

  it('answer a tab another delete took first as gone, not as the last tab', async () => {
    const db = await twoTabs();
    const token = { token: { id: 'tok' } };
    const [a, b] = await Promise.all([
      call(db, 'DELETE', '/api/documents/P/tabs/t1', token),
      call(db, 'DELETE', '/api/documents/P/tabs/t1', token),
    ]);
    expect([a.status, b.status]).toEqual([204, 204]);
    expect(tabsLeft(db)).toBe(1);
  });
});

// A link scoped to a tab is only valid while the tab is in the document (docs/specs/013-workspace/
// tab-scoped-share-links.md): deleting the tab revokes it at the index.
describe('deleting a tab', () => {
  it('takes the links scoped to it along, at the index', async () => {
    const db = await twoTabs();
    index.links = [
      { code: 'WHOLE234', tabId: null },
      { code: 'AAAA2222', tabId: 't2' },
      { code: 'BBBB3333', tabId: 't1' },
    ];
    index.revoked = [];
    const pending: Promise<unknown>[] = [];
    const res = await call(db, 'DELETE', '/api/documents/P/tabs/t2', {
      waitUntil: (p) => void pending.push(p),
    });
    expect(res.status).toBe(204);
    await Promise.all(pending);
    expect(index.revoked).toEqual(['AAAA2222']);
    expect(tabsLeft(db)).toBe(1);
  });
});

// docs/specs/012-collaboration/presentation-mode.md "A deleted tab's slides go with it".
describe("a deleted tab's slides", () => {
  it('leave the deck with it, notes and all', async () => {
    const db = await twoTabs();
    const slide = (id: string, tabId: string) => ({ id, tabId, elementIds: [], notes: 'Say this' });
    const deck = () =>
      db.sql.prepare("SELECT presentation FROM document WHERE id = 'P'").get() as {
        presentation: string | null;
      };
    db.sql
      .prepare("UPDATE document SET presentation = ? WHERE id = 'P'")
      .run(JSON.stringify({ decks: [{ slides: [slide('a', 't1'), slide('b', 't2')] }] }));
    expect((await call(db, 'DELETE', '/api/documents/P/tabs/t1')).status).toBe(204);
    expect(JSON.parse(deck().presentation!)).toEqual({ decks: [{ slides: [slide('b', 't2')] }] });
    expect((await call(db, 'DELETE', '/api/documents/P/tabs/t2')).status).toBe(204);
    expect(deck().presentation).toBeNull();
  });
});
