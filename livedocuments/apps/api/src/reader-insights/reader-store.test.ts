import { describe, expect, it } from 'vitest';
import {
  READER_FREE_MS,
  READER_PAGE_CAP_MS,
  READER_VIEWS_KEEP_MS,
  READER_VIEWS_MAX,
  readerRangeMs,
} from '@livedocuments/api-schema';
import { nodeItemSql } from '@liveworkspace/index-app/testing';
import { sqliteD1, type SqliteD1 } from '../test-sqlite-d1';
import { addReaderViewsPro } from './reader-schema';
import {
  countReaderOpens,
  deleteOldReaderViews,
  readReaderNumbers,
  readerKeyOf,
  readerWindow,
  readerSwitchOn,
  recordReaderOpen,
  setReaderSwitch,
  type ReaderOpenWrite,
} from './reader-store';

// Reader Insights' store on real SQLite (docs/specs/012-collaboration/reader-insights.md; blueprint RI1 to RI4): what
// each kind of reader keeps, cumulative writes, the caps, keeping by plan (180 days, 7 on Free), and the panel's numbers.

const NOW = Date.UTC(2026, 11, 19);
const DAY = 24 * 60 * 60 * 1000;

const open = (over: Partial<ReaderOpenWrite> = {}): ReaderOpenWrite => ({
  view: 'rv_0000000000000001',
  kind: 'anonymous',
  person: null,
  readerKey: 'k1',
  pages: [],
  ended: false,
  longer: true,
  ...over,
});

const rows = (db: SqliteD1, sql: string) => db.sql.prepare(sql).all();

describe('the switch', () => {
  it('is on until someone turns it off, and back', async () => {
    const db = sqliteD1();
    expect(await readerSwitchOn(db.env)).toBe(true);
    await setReaderSwitch(db.env, false);
    expect(await readerSwitchOn(db.env)).toBe(false);
    await setReaderSwitch(db.env, true);
    expect(await readerSwitchOn(db.env)).toBe(true);
  });
});

describe('recordReaderOpen (RI2, RI3)', () => {
  it('keeps a named reader by account, and nothing else of them', async () => {
    const db = sqliteD1();
    await recordReaderOpen(
      db.env,
      open({
        kind: 'named',
        person: 'user_ada',
        readerKey: 'leak',
        pages: [{ tab: 't1', page: 'p1', ms: 2500 }],
      }),
      NOW,
    );
    expect(rows(db, 'SELECT kind, person, reader_key, opened_at, ended FROM reader_views')).toEqual(
      [{ kind: 'named', person: 'user_ada', reader_key: null, opened_at: NOW, ended: 0 }],
    );
    expect(rows(db, 'SELECT tab_id, page_id, ms FROM reader_view_pages')).toEqual([
      { tab_id: 't1', page_id: 'p1', ms: 2500 },
    ]);
  });

  it('keeps an anonymous reader by its hash alone, never a person', async () => {
    const db = sqliteD1();
    await recordReaderOpen(db.env, open({ person: 'user_leak' }), NOW);
    expect(rows(db, 'SELECT kind, person, reader_key FROM reader_views')).toEqual([
      { kind: 'anonymous', person: null, reader_key: 'k1' },
    ]);
  });

  it('keeps a private reader an open and its end only: no person, no hash, no page, no time', async () => {
    const db = sqliteD1();
    await recordReaderOpen(
      db.env,
      open({
        kind: 'private',
        person: 'user_ada',
        readerKey: 'k1',
        ended: true,
        pages: [{ tab: 't1', page: 'p1', ms: 9000 }],
      }),
      NOW,
    );
    expect(rows(db, 'SELECT kind, person, reader_key, ended FROM reader_views')).toEqual([
      { kind: 'private', person: null, reader_key: null, ended: 1 },
    ]);
    expect(rows(db, 'SELECT * FROM reader_view_pages')).toEqual([]);
    // A later write claiming otherwise adds no pages to it: its reader is the first write's.
    await recordReaderOpen(
      db.env,
      open({ kind: 'anonymous', pages: [{ tab: 't1', page: 'p1', ms: 9000 }] }),
      NOW + 1000,
    );
    expect(rows(db, 'SELECT kind FROM reader_views')).toEqual([{ kind: 'private' }]);
    expect(rows(db, 'SELECT * FROM reader_view_pages')).toEqual([]);
  });

  it('is cumulative: a repeat changes nothing, times only rise to the cap, the end stays reached', async () => {
    const db = sqliteD1();
    const page = (ms: number) => [{ tab: 't1', page: 'p1', ms }];
    await recordReaderOpen(db.env, open({ pages: page(4000), ended: true }), NOW);
    await recordReaderOpen(db.env, open({ pages: page(4000), ended: false }), NOW + 30_000);
    await recordReaderOpen(db.env, open({ pages: page(3000) }), NOW + 60_000);
    expect(rows(db, 'SELECT ms FROM reader_view_pages')).toEqual([{ ms: 4000 }]);
    expect(rows(db, 'SELECT opened_at, seen_at, ended FROM reader_views')).toEqual([
      { opened_at: NOW, seen_at: NOW + 60_000, ended: 1 },
    ]);
    await recordReaderOpen(db.env, open({ pages: page(READER_PAGE_CAP_MS * 3) }), NOW + 90_000);
    expect(rows(db, 'SELECT ms FROM reader_view_pages')).toEqual([{ ms: READER_PAGE_CAP_MS }]);
  });

  it('lets the oldest open go when a new one passes the most a document keeps', async () => {
    const db = sqliteD1();
    const insert = db.sql.prepare(
      "INSERT INTO reader_views (id, kind, opened_at, seen_at) VALUES (?, 'private', ?, ?)",
    );
    for (let i = 0; i < READER_VIEWS_MAX; i++) insert.run(`rv_${i}`, NOW - DAY + i, NOW);
    await recordReaderOpen(db.env, open({ view: 'rv_ffffffffffffffff' }), NOW);
    expect(rows(db, 'SELECT COUNT(*) AS n FROM reader_views')).toEqual([{ n: READER_VIEWS_MAX }]);
    expect(rows(db, "SELECT id FROM reader_views WHERE id = 'rv_0'")).toEqual([]);
  });
});

describe('deleteOldReaderViews (RI4)', () => {
  it('takes opens past 180 days, pages and all, and keeps the rest', async () => {
    const db = sqliteD1();
    const page = [{ tab: 't1', page: 'p1', ms: 3000 }];
    await recordReaderOpen(
      db.env,
      open({ view: 'rv_aaaaaaaaaaaaaaaa', pages: page }),
      NOW - READER_VIEWS_KEEP_MS - 1,
    );
    await recordReaderOpen(db.env, open({ view: 'rv_bbbbbbbbbbbbbbbb', pages: page }), NOW - DAY);
    expect(await deleteOldReaderViews(db.env, NOW)).toBe(1);
    expect(rows(db, 'SELECT id FROM reader_views')).toEqual([{ id: 'rv_bbbbbbbbbbbbbbbb' }]);
    expect(rows(db, 'SELECT view_id FROM reader_view_pages')).toEqual([
      { view_id: 'rv_bbbbbbbbbbbbbbbb' },
    ]);
  });

  // Work Tracker 1971.
  it('takes an open recorded on Free after its 7 days, and never one recorded on Pro before its 180', async () => {
    const db = sqliteD1();
    const page = [{ tab: 't1', page: 'p1', ms: 3000 }];
    const at = (view: string, longer: boolean, openedAt: number) =>
      recordReaderOpen(db.env, open({ view, longer, pages: page }), openedAt);
    await at('rv_free_old', false, NOW - READER_FREE_MS - 1);
    await at('rv_free_new', false, NOW - READER_FREE_MS + 1);
    await at('rv_pro_mid', true, NOW - 30 * DAY);
    await at('rv_pro_edge', true, NOW - READER_VIEWS_KEEP_MS + 1);
    expect(await deleteOldReaderViews(db.env, NOW)).toBe(1);
    expect(rows(db, 'SELECT id FROM reader_views ORDER BY id')).toEqual([
      { id: 'rv_free_new' },
      { id: 'rv_pro_edge' },
      { id: 'rv_pro_mid' },
    ]);
    expect(rows(db, "SELECT 1 FROM reader_view_pages WHERE view_id = 'rv_free_old'")).toEqual([]);
  });
});

// Work Tracker 1971: each open keeps the plan it was recorded on, and a read never shows one past its expiry.
describe('by plan (RI4)', () => {
  it('marks an open by its first write’s plan, never changed by a later one', async () => {
    const db = sqliteD1();
    await recordReaderOpen(db.env, open({ view: 'rv_f', longer: false }), NOW);
    await recordReaderOpen(db.env, open({ view: 'rv_f', longer: true }), NOW + 30_000);
    await recordReaderOpen(db.env, open({ view: 'rv_p', longer: true }), NOW);
    await recordReaderOpen(db.env, open({ view: 'rv_p', longer: false }), NOW + 30_000);
    expect(rows(db, 'SELECT id, pro FROM reader_views ORDER BY id')).toEqual([
      { id: 'rv_f', pro: 0 },
      { id: 'rv_p', pro: 1 },
    ]);
  });

  it('never reads an open recorded on Free past its 7 days, even for All Time before the upkeep', async () => {
    const db = sqliteD1();
    await recordReaderOpen(db.env, open({ view: 'rv_f_old', longer: false }), NOW - 8 * DAY);
    await recordReaderOpen(db.env, open({ view: 'rv_f_new', longer: false }), NOW - 2 * DAY);
    await recordReaderOpen(db.env, open({ view: 'rv_p_old', longer: true }), NOW - 20 * DAY);
    await recordReaderOpen(db.env, open({ view: 'rv_p_new', longer: true }), NOW - DAY);
    const all = readerWindow(NOW, readerRangeMs('all'));
    const week = readerWindow(NOW, readerRangeMs('7d'));
    expect((await readReaderNumbers(db.env, all, null)).totals.opens).toBe(3);
    expect(await countReaderOpens(db.env, all)).toBe(3);
    // The last 7 days: one from each plan; the Pro one from 20 days ago is kept but not in it.
    expect((await readReaderNumbers(db.env, week, null)).totals.opens).toBe(2);
    expect(await countReaderOpens(db.env, week)).toBe(2);
  });

  it('gives every open kept before the column a Pro mark, and adds the column once', () => {
    const db = sqliteD1();
    db.sql.exec('DROP TABLE reader_view_pages');
    db.sql.exec('DROP TABLE reader_views');
    db.sql.exec(
      `CREATE TABLE reader_views (id TEXT PRIMARY KEY, kind TEXT NOT NULL, person TEXT NULL, reader_key TEXT NULL,
        opened_at INTEGER NOT NULL, seen_at INTEGER NOT NULL, ended INTEGER NOT NULL DEFAULT 0)`,
    );
    db.sql
      .prepare(
        "INSERT INTO reader_views (id, kind, opened_at, seen_at) VALUES ('rv_was', 'private', 1, 1)",
      )
      .run();
    const item = nodeItemSql(db.sql);
    const run = (q: string) => item.exec(q);
    addReaderViewsPro(run);
    addReaderViewsPro(run);
    expect(rows(db, 'SELECT id, pro FROM reader_views')).toEqual([{ id: 'rv_was', pro: 1 }]);
  });
});

describe('readReaderNumbers', () => {
  async function seeded(): Promise<SqliteD1> {
    const db = sqliteD1();
    const p = (page: string, ms: number) => ({ tab: 't1', page, ms });
    // Ada twice (named), a guest twice (one person by hash), a link visitor with no identity, a private reader.
    await recordReaderOpen(
      db.env,
      open({
        view: 'rv_a1',
        kind: 'named',
        person: 'user_ada',
        pages: [p('p1', 4000), p('p2', 6000), p('p3', 2000)],
        ended: true,
      }),
      NOW - 2 * DAY,
    );
    await recordReaderOpen(
      db.env,
      open({ view: 'rv_a2', kind: 'named', person: 'user_ada', pages: [p('p1', 2000)] }),
      NOW - DAY,
    );
    await recordReaderOpen(
      db.env,
      open({ view: 'rv_g1', readerKey: 'kg', pages: [p('p1', 8000), p('p2', 2000)] }),
      NOW - 3 * DAY,
    );
    await recordReaderOpen(
      db.env,
      open({ view: 'rv_g2', readerKey: 'kg', pages: [p('p1', 2000)] }),
      NOW - 40 * DAY,
    );
    await recordReaderOpen(
      db.env,
      open({ view: 'rv_l1', readerKey: null, pages: [p('p1', 2000)] }),
      NOW - 5 * DAY,
    );
    await recordReaderOpen(
      db.env,
      open({ view: 'rv_x1', kind: 'private', readerKey: null, ended: true }),
      NOW - 6 * DAY,
    );
    // Another tab's page never counts towards this tab's.
    await recordReaderOpen(
      db.env,
      open({ view: 'rv_o1', readerKey: 'ko', pages: [{ tab: 't2', page: 'q1', ms: 2000 }] }),
      NOW - DAY,
    );
    return db;
  }

  it('sums opens, people and ends over the range, and each page of the tab', async () => {
    const db = await seeded();
    const n = await readReaderNumbers(db.env, readerWindow(NOW, readerRangeMs('30d')), 't1');
    // Ada, the guest, the link visitor, the private reader and the other tab's reader.
    expect(n.totals).toEqual({ opens: 6, people: 5, ended: 2 });
    expect(n.others).toBe(4);
    expect(n.tabOpens).toBe(4);
    expect([...n.pages].sort((a, b) => a.page.localeCompare(b.page))).toEqual([
      { page: 'p1', reached: 4, avgMs: 4000 },
      { page: 'p2', reached: 2, avgMs: 4000 },
      { page: 'p3', reached: 1, avgMs: 2000 },
    ]);
    expect(n.people).toEqual([
      {
        person: 'user_ada',
        opens: 2,
        lastOpenedAt: NOW - DAY,
        ms: 14000,
        pages: expect.arrayContaining(['p1', 'p2', 'p3']),
      },
    ]);
  });

  it('reads all that is kept for All Time, and a week for 7 Days', async () => {
    const db = await seeded();
    const all = await readReaderNumbers(db.env, readerWindow(NOW, readerRangeMs('all')), null);
    expect(all.totals.opens).toBe(7);
    expect(all.pages).toEqual([]);
    const week = await readReaderNumbers(db.env, readerWindow(NOW, readerRangeMs('7d')), 't1');
    expect(week.totals.opens).toBe(6);
    // Never older than 180 days, whatever the range asks; Free's opens never past their 7.
    expect(readerWindow(NOW, 10 * READER_VIEWS_KEEP_MS)).toEqual({
      since: NOW - READER_VIEWS_KEEP_MS,
      freeSince: NOW - READER_FREE_MS,
    });
  });

  it('answers zeros for a document nobody has opened', async () => {
    const db = sqliteD1();
    expect(await readReaderNumbers(db.env, { since: 0, freeSince: 0 }, 't1')).toEqual({
      totals: { opens: 0, people: 0, ended: 0 },
      others: 0,
      pages: [],
      tabOpens: 0,
      people: [],
    });
  });
});

describe('readerKeyOf', () => {
  it('is the same for one subject on one document, and differs on another', async () => {
    const a = await readerKeyOf('D1', 'guest_x');
    expect(a).toMatch(/^[0-9a-f]{32}$/);
    expect(await readerKeyOf('D1', 'guest_x')).toBe(a);
    expect(await readerKeyOf('D2', 'guest_x')).not.toBe(a);
  });
});
