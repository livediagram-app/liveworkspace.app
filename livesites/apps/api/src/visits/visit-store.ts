// A site's counts in its own storage (docs/specs/040-publishing/site-dashboard.md "What is kept"): the host's totals
// added up by day, what the dashboard reads of them, how many answers each Contact form has sent on, and the tables
// Download Your Data takes. Over the room's SQLite directly, never the content's database, so a count is not an edit.

import {
  DAYS_READ,
  dayOf,
  dayPlus,
  isDay,
  isWebsiteName,
  KEEP_DAYS,
  OTHER_WEBSITES,
  PAGE_MAX,
  type PageCount,
  type PageVisits,
  type ReferrerVisits,
  type SiteVisits,
} from '@livesites/api-schema/site-visits';
import type { ExportTable } from '@liveworkspace/index-app';

/** Different websites' names kept for a site a day; the rest are Other Websites. */
export const REFERRERS_A_DAY = 100;
/** Different pages kept for a site a day. */
export const PAGES_A_DAY = 1_000;
/** Websites named for one page, and for the site; the rest are together. */
const NAMED_FOR_A_PAGE = 5;
const NAMED_FOR_THE_SITE = 20;
/** One batch's largest believable total for a page: past it the batch is not the host's. */
const COUNT_MAX = 10_000_000;

/** The slice of SQLite this uses: `SqlStorage.exec` in the room, node's SQLite in tests. */
export type VisitSql = {
  rows<T>(query: string, ...bindings: unknown[]): T[];
  /** Runs `fn` as one transaction. */
  once(fn: () => void): void;
};

export type AnswerCount = { total: number; seen: number };

const isCount = (v: unknown): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= COUNT_MAX;

/** A batch's row as the host makes it, or null: the day recent, the page an address, the numbers numbers. */
export function readPageCount(v: unknown, today: string): PageCount | null {
  if (typeof v !== 'object' || v === null) return null;
  const c = v as Record<string, unknown>;
  // A batch gathered around midnight, here or there.
  if (!isDay(c.day) || c.day > dayPlus(today, 1) || c.day < dayPlus(today, -1)) return null;
  if (typeof c.page !== 'string' || !c.page.startsWith('/') || c.page.length > PAGE_MAX)
    return null;
  if (!isCount(c.views) || !isCount(c.visits) || c.visits > c.views || c.views === 0) return null;
  const from: Record<string, number> = {};
  let named = 0;
  for (const [name, n] of Object.entries((c.from ?? {}) as Record<string, unknown>)) {
    if (!isCount(n) || n === 0 || (name !== OTHER_WEBSITES && !isWebsiteName(name))) continue;
    from[name] = n;
    named += n;
  }
  return {
    day: c.day,
    page: c.page,
    views: c.views,
    visits: c.visits,
    from: named <= c.visits ? from : {},
  };
}

/** The most visited `keep`, then the rest together under Other Websites. */
function topOf(rows: readonly ReferrerVisits[], keep: number): ReferrerVisits[] {
  const named = rows.filter((r) => r.name !== OTHER_WEBSITES);
  const rest =
    rows.filter((r) => r.name === OTHER_WEBSITES).reduce((n, r) => n + r.visits, 0) +
    named.slice(keep).reduce((n, r) => n + r.visits, 0);
  return [...named.slice(0, keep), ...(rest > 0 ? [{ name: OTHER_WEBSITES, visits: rest }] : [])];
}

/** One field of a CSV row, quoted, and never one a spreadsheet would run. */
const field = (v: string | number) => {
  const text = typeof v === 'string' && /^[=+\-@\t\r]/.test(v) ? `'${v}` : String(v);
  return `"${text.replaceAll('"', '""')}"`;
};
const csv = (rows: readonly (readonly (string | number)[])[]) =>
  rows.map((r) => r.map(field).join(',')).join('\r\n') + '\r\n';

export function visitStore(sql: VisitSql, now: () => number = Date.now) {
  /** The day old days were last dropped on. */
  let swept = '';
  const today = () => dayOf(now());

  const sweep = (day: string) => {
    if (swept === day) return;
    const first = dayPlus(day, 1 - KEEP_DAYS);
    for (const table of ['visit_pages', 'visit_referrers'])
      sql.rows(`DELETE FROM ${table} WHERE day < ?`, first);
    swept = day;
  };

  return {
    /** Drops the days past KEEP_DAYS: the room's daily upkeep, so they go from a site nobody visits too. */
    dropOld(): void {
      sql.once(() => sweep(today()));
    },

    /** Adds the host's totals to the days'. What is not the host's shape is left out. */
    record(pages: readonly unknown[]): void {
      const day = today();
      const counts = pages.flatMap((p) => readPageCount(p, day) ?? []);
      if (counts.length === 0) return;
      sql.once(() => {
        sweep(day);
        for (const c of counts) {
          const has =
            sql.rows('SELECT 1 FROM visit_pages WHERE day = ? AND page = ?', c.day, c.page).length >
            0;
          const held = has
            ? 0
            : sql.rows<{ n: number }>(
                'SELECT COUNT(*) AS n FROM visit_pages WHERE day = ?',
                c.day,
              )[0]!.n;
          if (held >= PAGES_A_DAY) continue;
          sql.rows(
            `INSERT INTO visit_pages (day, page, views, visits) VALUES (?, ?, ?, ?)
             ON CONFLICT (day, page) DO UPDATE SET views = views + excluded.views, visits = visits + excluded.visits`,
            c.day,
            c.page,
            c.views,
            c.visits,
          );
          if (Object.keys(c.from).length === 0) continue;
          const names = new Set(
            sql
              .rows<{ name: string }>(
                'SELECT DISTINCT name FROM visit_referrers WHERE day = ?',
                c.day,
              )
              .map((r) => r.name),
          );
          for (const [name, visits] of Object.entries(c.from)) {
            const kept = names.has(name) || names.size < REFERRERS_A_DAY ? name : OTHER_WEBSITES;
            names.add(kept);
            sql.rows(
              `INSERT INTO visit_referrers (day, page, name, visits) VALUES (?, ?, ?, ?)
               ON CONFLICT (day, page, name) DO UPDATE SET visits = visits + excluded.visits`,
              c.day,
              c.page,
              kept,
              visits,
            );
          }
        }
      });
    },

    /** What the dashboard shows of them. */
    read(): SiteVisits {
      const day = today();
      const from30 = dayPlus(day, -29);
      const from7 = dayPlus(day, -6);
      const pages = sql.rows<Omit<PageVisits, 'from'>>(
        `SELECT page,
                SUM(views) AS views30, SUM(visits) AS visits30,
                SUM(CASE WHEN day >= ? THEN views ELSE 0 END) AS views7,
                SUM(CASE WHEN day >= ? THEN visits ELSE 0 END) AS visits7
           FROM visit_pages WHERE day >= ? GROUP BY page ORDER BY views30 DESC, page LIMIT ?`,
        from7,
        from7,
        from30,
        PAGES_A_DAY,
      );
      const referrers = sql.rows<ReferrerVisits & { page: string }>(
        `SELECT page, name, SUM(visits) AS visits FROM visit_referrers
          WHERE day >= ? GROUP BY page, name ORDER BY visits DESC, name`,
        from30,
      );
      const byPage = new Map<string, ReferrerVisits[]>();
      const bySite = new Map<string, number>();
      for (const { page, name, visits } of referrers) {
        byPage.set(page, [...(byPage.get(page) ?? []), { name, visits }]);
        bySite.set(name, (bySite.get(name) ?? 0) + visits);
      }
      return {
        today: day,
        since:
          sql.rows<{ day: string | null }>('SELECT MIN(day) AS day FROM visit_pages')[0]?.day ??
          null,
        days: sql.rows(
          `SELECT day, SUM(views) AS views, SUM(visits) AS visits FROM visit_pages
            WHERE day >= ? GROUP BY day ORDER BY day`,
          dayPlus(day, 1 - DAYS_READ),
        ),
        pages: pages.map((p) => ({
          ...p,
          from: topOf(byPage.get(p.page) ?? [], NAMED_FOR_A_PAGE),
        })),
        from: topOf(
          [...bySite]
            .map(([name, visits]) => ({ name, visits }))
            .sort((a, b) => b.visits - a.visits || (a.name < b.name ? -1 : 1)),
          NAMED_FOR_THE_SITE,
        ),
      };
    },

    /** One more answer sent on from a Contact form: how many, never what. */
    noteAnswer(section: string): void {
      sql.rows(
        `INSERT INTO answer_totals (section, answers) VALUES (?, 1)
         ON CONFLICT (section) DO UPDATE SET answers = answers + 1`,
        section,
      );
    },

    /** Each Contact form's answers so far, and how many of them a person has seen. */
    answers(person: string): Map<string, AnswerCount> {
      const rows = sql.rows<{ section: string; total: number; seen: number }>(
        `SELECT t.section, t.answers AS total, MIN(t.answers, COALESCE(s.seen, 0)) AS seen
           FROM answer_totals t LEFT JOIN answers_seen s ON s.section = t.section AND s.person = ?`,
        person,
      );
      return new Map(rows.map((r) => [r.section, { total: r.total, seen: r.seen }]));
    },

    /** A person has seen every answer a form has sent on. */
    markSeen(person: string, section: string): void {
      sql.rows(
        `INSERT INTO answers_seen (person, section, seen)
           SELECT ?, section, answers FROM answer_totals WHERE section = ?
         ON CONFLICT (person, section) DO UPDATE SET seen = excluded.seen`,
        person,
        section,
      );
    },

    /** A closed account leaves nothing of what it had seen. */
    forgetPeople(people: readonly string[]): void {
      for (const person of people) sql.rows('DELETE FROM answers_seen WHERE person = ?', person);
    },

    /** The counts for Download Your Data; none when nothing was counted. */
    tables(): ExportTable[] {
      const pages = sql.rows<{ day: string; page: string; views: number; visits: number }>(
        'SELECT day, page, views, visits FROM visit_pages ORDER BY day, page',
      );
      const from = sql.rows<{ day: string; page: string; name: string; visits: number }>(
        'SELECT day, page, name, visits FROM visit_referrers ORDER BY day, page, name',
      );
      const table = (name: string, rows: (string | number)[][]): ExportTable[] =>
        rows.length > 1 ? [{ name, kind: 'sheet', csv: csv(rows) }] : [];
      return [
        ...table('Visits', [
          ['Day', 'Page', 'Views', 'Visits'],
          ...pages.map((r) => [r.day, r.page, r.views, r.visits]),
        ]),
        ...table('Referring Websites', [
          ['Day', 'Page', 'Website', 'Visits'],
          ...from.map((r) => [r.day, r.page, r.name || 'Other Websites', r.visits]),
        ]),
      ];
    },
  };
}

export type VisitStore = ReturnType<typeof visitStore>;

/** The store over a Durable Object's storage. */
export function roomVisitStore(storage: DurableObjectStorage): VisitStore {
  return visitStore({
    rows: <T>(query: string, ...bindings: unknown[]) =>
      storage.sql.exec(query, ...bindings).toArray() as T[],
    once: (fn) => storage.transactionSync(fn),
  });
}
