// Reader Insights' store (docs/specs/012-collaboration/reader-insights.md "What is recorded", "Keeping"; blueprint
// RI1 to RI4): the opens a document's readers make, kept in the document's own SQLite (reader-schema.ts). Writes are
// upserts of cumulative numbers, so a retried or repeated write changes nothing; reads are a few aggregates over the
// range, never past an open's expiry: 180 days for one recorded with the longer history, 7 for one recorded on Free
// (Work Tracker 1971).

import {
  READER_FREE_MS,
  READER_PAGE_CAP_MS,
  READER_PEOPLE_MAX,
  READER_VIEW_PAGES_MAX,
  READER_VIEWS_KEEP_MS,
  READER_VIEWS_MAX,
  type ReaderPageTime,
} from '@livedocuments/api-schema';
import type { DocumentEnv } from '../types';

/** What may be kept of a reader (RI2). */
export type ReaderKind = 'named' | 'anonymous' | 'private';

export type ReaderOpenWrite = {
  view: string;
  kind: ReaderKind;
  /** The account id: a named reader's only. */
  person: string | null;
  /** The one-way hash: an anonymous reader with an identity only. */
  readerKey: string | null;
  /** Nothing is kept for a private reader. */
  pages: readonly ReaderPageTime[];
  ended: boolean;
  /** Recorded with the longer history (the owner's plan has it, or Pro is off): kept 180 days, else 7. Fixed by the
   *  open's first write. */
  longer: boolean;
};

/** The switch: on unless someone turned it off (no row is on). */
export async function readerSwitchOn(env: DocumentEnv): Promise<boolean> {
  const row = await env.DOCUMENT_DB.prepare('SELECT on_ FROM reader_insights WHERE id = 1').first<{
    on_: number;
  }>();
  return row ? row.on_ === 1 : true;
}

export async function setReaderSwitch(env: DocumentEnv, on: boolean): Promise<void> {
  await env.DOCUMENT_DB.prepare(
    'INSERT INTO reader_insights (id, on_) VALUES (1, ?1) ON CONFLICT (id) DO UPDATE SET on_ = ?1',
  )
    .bind(on ? 1 : 0)
    .run();
}

/**
 * One open's numbers so far (RI3): the open made on its first write, its reader fixed then; after that only its last
 * heard time moves, its end is ORed and each page's time only rises, to the cap. A new open past READER_VIEWS_MAX
 * takes the oldest's place.
 */
export async function recordReaderOpen(
  env: DocumentEnv,
  write: ReaderOpenWrite,
  now: number,
): Promise<void> {
  const db = env.DOCUMENT_DB;
  const known = await db
    .prepare('SELECT 1 AS known FROM reader_views WHERE id = ?1')
    .bind(write.view)
    .first<{ known: number }>();
  const statements = [
    db
      .prepare(
        `INSERT INTO reader_views (id, kind, person, reader_key, opened_at, seen_at, ended, pro)
         VALUES (?1, ?2, ?3, ?4, ?5, ?5, ?6, ?7)
         ON CONFLICT (id) DO UPDATE SET seen_at = MAX(seen_at, excluded.seen_at), ended = MAX(ended, excluded.ended)`,
      )
      .bind(
        write.view,
        write.kind,
        write.kind === 'named' ? write.person : null,
        write.kind === 'anonymous' ? write.readerKey : null,
        now,
        write.ended ? 1 : 0,
        write.longer ? 1 : 0,
      ),
  ];
  if (write.kind !== 'private') {
    for (const p of write.pages.slice(0, READER_VIEW_PAGES_MAX)) {
      statements.push(
        db
          .prepare(
            // Never onto a private open (its kind is the first write's), and never past the pages an open may hold.
            `INSERT INTO reader_view_pages (view_id, tab_id, page_id, ms)
             SELECT ?1, ?2, ?3, MIN(?4, ${READER_PAGE_CAP_MS})
              WHERE EXISTS (SELECT 1 FROM reader_views WHERE id = ?1 AND kind <> 'private')
                AND (SELECT COUNT(*) FROM reader_view_pages WHERE view_id = ?1) < ${READER_VIEW_PAGES_MAX}
             ON CONFLICT (view_id, tab_id, page_id) DO UPDATE SET ms = MAX(ms, excluded.ms)`,
          )
          .bind(write.view, p.tab, p.page, p.ms),
      );
    }
  }
  if (!known) {
    statements.push(
      db.prepare(
        `DELETE FROM reader_views WHERE id IN (
           SELECT id FROM reader_views ORDER BY opened_at ASC, rowid ASC
            LIMIT MAX(0, (SELECT COUNT(*) FROM reader_views) - ${READER_VIEWS_MAX}))`,
      ),
    );
  }
  await db.batch(statements);
}

/** The daily upkeep (RI4): every open past its expiry goes, with its pages: 180 days for one recorded with the
 *  longer history, 7 days for one recorded on Free. */
export async function deleteOldReaderViews(env: DocumentEnv, now: number): Promise<number> {
  const res = await env.DOCUMENT_DB.prepare(
    'DELETE FROM reader_views WHERE opened_at < ?1 OR (pro = 0 AND opened_at < ?2)',
  )
    .bind(now - READER_VIEWS_KEEP_MS, now - READER_FREE_MS)
    .run();
  return res.meta.changes ?? 0;
}

/** Which opens a read may show (RI4): opened since the range's start (never past 180 days), and one recorded on Free
 *  only within its 7 days, so an upgrade never reveals an older one, even before the upkeep runs. */
export type ReaderWindow = { since: number; freeSince: number };

export function readerWindow(now: number, rangeMs: number): ReaderWindow {
  return { since: now - Math.min(rangeMs, READER_VIEWS_KEEP_MS), freeSince: now - READER_FREE_MS };
}

// The window's condition on an open `v`, binding ?1 (since) and ?2 (freeSince).
const SHOWN = '(v.opened_at >= ?1 AND (v.pro = 1 OR v.opened_at >= ?2))';

/** How many opens a read over `window` may show. */
export async function countReaderOpens(env: DocumentEnv, window: ReaderWindow): Promise<number> {
  const row = await env.DOCUMENT_DB.prepare(
    `SELECT COUNT(*) AS n FROM reader_views v WHERE ${SHOWN}`,
  )
    .bind(window.since, window.freeSince)
    .first<{ n: number }>();
  return row?.n ?? 0;
}

export type ReaderNumbers = {
  totals: { opens: number; people: number; ended: number };
  others: number;
  pages: { page: string; reached: number; avgMs: number }[];
  tabOpens: number;
  people: { person: string; opens: number; lastOpenedAt: number; ms: number; pages: string[] }[];
};

/** The panel's numbers over `window`, the pages and each person's progress on `tab` (none without one). */
export async function readReaderNumbers(
  env: DocumentEnv,
  window: ReaderWindow,
  tab: string | null,
): Promise<ReaderNumbers> {
  const { since, freeSince } = window;
  const db = env.DOCUMENT_DB;
  // A person is a named account, else an anonymous hash; an open with neither (a private reader, a link visitor with
  // no identity) is a person of its own.
  const totals = await db
    .prepare(
      `SELECT COUNT(*) AS opens,
              COALESCE(SUM(ended), 0) AS ended,
              COUNT(DISTINCT CASE WHEN kind = 'named' THEN 'p:' || person
                                  WHEN reader_key IS NOT NULL THEN 'k:' || reader_key END)
                + COALESCE(SUM(CASE WHEN kind = 'named' OR reader_key IS NOT NULL THEN 0 ELSE 1 END), 0) AS people,
              COALESCE(SUM(CASE WHEN kind = 'named' THEN 0 ELSE 1 END), 0) AS others
         FROM reader_views v WHERE ${SHOWN}`,
    )
    .bind(since, freeSince)
    .first<{ opens: number; ended: number; people: number; others: number }>();
  const people = await db
    .prepare(
      `SELECT v.person AS person, COUNT(*) AS opens, MAX(v.opened_at) AS last,
              COALESCE((SELECT SUM(p.ms) FROM reader_view_pages p JOIN reader_views w ON w.id = p.view_id
                         WHERE w.person = v.person AND w.kind = 'named' AND w.opened_at >= ?1
                           AND (w.pro = 1 OR w.opened_at >= ?2)), 0) AS ms
         FROM reader_views v
        WHERE v.kind = 'named' AND ${SHOWN} AND v.person IS NOT NULL
        GROUP BY v.person ORDER BY last DESC LIMIT ${READER_PEOPLE_MAX}`,
    )
    .bind(since, freeSince)
    .all<{ person: string; opens: number; last: number; ms: number }>();
  let pages: ReaderNumbers['pages'] = [];
  let tabOpens = 0;
  const reached = new Map<string, string[]>();
  if (tab !== null) {
    const pageRows = await db
      .prepare(
        `SELECT p.page_id AS page, COUNT(*) AS reached, CAST(ROUND(AVG(p.ms)) AS INTEGER) AS avg_ms
           FROM reader_view_pages p JOIN reader_views v ON v.id = p.view_id
          WHERE ${SHOWN} AND p.tab_id = ?3
          GROUP BY p.page_id`,
      )
      .bind(since, freeSince, tab)
      .all<{ page: string; reached: number; avg_ms: number }>();
    pages = pageRows.results.map((r) => ({ page: r.page, reached: r.reached, avgMs: r.avg_ms }));
    const opens = await db
      .prepare(
        `SELECT COUNT(DISTINCT p.view_id) AS n
           FROM reader_view_pages p JOIN reader_views v ON v.id = p.view_id
          WHERE ${SHOWN} AND p.tab_id = ?3`,
      )
      .bind(since, freeSince, tab)
      .first<{ n: number }>();
    tabOpens = opens?.n ?? 0;
    const personPages = await db
      .prepare(
        `SELECT DISTINCT v.person AS person, p.page_id AS page
           FROM reader_view_pages p JOIN reader_views v ON v.id = p.view_id
          WHERE v.kind = 'named' AND ${SHOWN} AND p.tab_id = ?3`,
      )
      .bind(since, freeSince, tab)
      .all<{ person: string; page: string }>();
    for (const r of personPages.results)
      reached.set(r.person, [...(reached.get(r.person) ?? []), r.page]);
  }
  return {
    totals: {
      opens: totals?.opens ?? 0,
      people: totals?.people ?? 0,
      ended: totals?.ended ?? 0,
    },
    others: totals?.others ?? 0,
    pages,
    tabOpens,
    people: people.results.map((r) => ({
      person: r.person,
      opens: r.opens,
      lastOpenedAt: r.last,
      ms: r.ms,
      pages: reached.get(r.person) ?? [],
    })),
  };
}

/** An anonymous reader's one-way hash (RI2): the same subject on the same document is one person, and the hash says
 *  nothing about them anywhere else. */
export async function readerKeyOf(documentId: string, subject: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(`${documentId}:${subject}`),
  );
  return [...new Uint8Array(digest).slice(0, 16)]
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/** A closed account's opens (reader-insights.md "Keeping"): they stay in the totals as one anonymous reader, under a
 *  key made of nothing of theirs. */
export const forgetReaderStatement = (db: D1Database, idList: string): D1PreparedStatement =>
  db
    .prepare(
      `UPDATE reader_views SET kind = 'anonymous', person = NULL, reader_key = ?1
        WHERE person IN (SELECT value FROM json_each(?2))`,
    )
    .bind(crypto.randomUUID().replaceAll('-', ''), idList);
