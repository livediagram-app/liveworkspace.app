// Insights' writing (docs/specs/030-knowledgebase/insights.md "Edits Over 14 Days", "Top Contributors and Pages With
// One Writer"; Work Tracker 1699, 1700): what the room already keeps of who writes, read in three bounded statements of
// the overview's one read. Edits come from the activity log (page-activity.ts), whose `saved` rows fold a writer's
// saves of a page within an hour into one row with a count; the writers from `page_editors` (page-editors.ts), one row a
// page and writer. No account id leaves here: the route turns each into a name (insights-people.ts).
import {
  ACTIVITY_ROWS_MAX,
  type KnowledgeOneWriterPage,
  type KnowledgeOverviewResponse,
  type KnowledgePersonShown,
  type KnowledgeWriter,
} from '@liveknowledge/api-schema';
import { READS_TREND_DAYS, dailyReads, type DailyReadsRow } from '@liveknowledge/knowledge';
import type { DocumentEnv } from '../types';
import { knowledgeDb } from './knowledge-db';

const DAY_MS = 86_400_000;
/** Top Contributors counts the pages written in this many days. */
export const WRITERS_DAYS = 90;
/** How many writers Top Contributors lists. */
export const TOP_WRITERS = 5;
/** How many one-writer pages the read carries (6 show before Show All). */
export const ONE_WRITER_PAGES = 10;

/** The start of the UTC day `days - 1` days back: the first day the trend draws. */
const windowStart = (now: number, days: number): number =>
  Math.floor(now / DAY_MS) * DAY_MS - (days - 1) * DAY_MS;

export type EditsRow = DailyReadsRow & { kept: number; oldest: number | null };

/** The last READS_TREND_DAYS days' saves by UTC day, people and agents apart (a row an agent wrote has `agent` set),
 *  summed from each row's count, with how many rows the log holds and its oldest, so a full log is said. A page in the
 *  Trash keeps its rows, so it is still counted. */
export async function dailyEditsRead(env: DocumentEnv, now: number): Promise<EditsRow[]> {
  const { results } = await knowledgeDb(env)
    .prepare(
      `SELECT strftime('%Y-%m-%d', at / 1000, 'unixepoch') AS day,
              CASE WHEN agent = '' THEN 'person' ELSE 'agent' END AS readerKind,
              SUM(count) AS reads,
              (SELECT COUNT(*) FROM page_activity) AS kept,
              (SELECT MIN(at) FROM page_activity) AS oldest
         FROM page_activity WHERE kind = 'saved' AND at >= ? GROUP BY 1, 2`,
    )
    .bind(windowStart(now, READS_TREND_DAYS))
    .all<EditsRow>();
  return results ?? [];
}

/** The 14 days filled with noughts, and the first day kept when the log is full and holds fewer. */
export function editsTrend(
  rows: readonly EditsRow[],
  now: number,
): NonNullable<KnowledgeOverviewResponse['edits']> {
  const days = dailyReads(rows, now);
  const first = rows[0];
  const full = first !== undefined && first.kept >= ACTIVITY_ROWS_MAX;
  if (!full || first.oldest === null || first.oldest <= windowStart(now, READS_TREND_DAYS))
    return { days };
  return { days, keptSince: new Date(first.oldest).toISOString().slice(0, 10) };
}

// Who a row's profile is read by: a person's key, which is their id where the row shows a guest's name; an agent's
// person. Only the name and colour it brings leave the api (`writingLists`).
const WRITER_ID = "CASE WHEN pe.kind = 'ai' THEN pe.by ELSE pe.who END";

export type WriterRow = { agent: string | null; personId: string; pages: number; lastAt: number };

/** The writers of the most pages in WRITERS_DAYS days: a person by their id, an agent by its name and the person it acts
 *  for, most pages first, then the latest edit. A page no longer in the knowledgebase is left out. */
export async function topWritersRead(
  env: DocumentEnv,
  documentId: string,
  now: number,
): Promise<WriterRow[]> {
  const { results } = await env.DOCUMENT_DB.prepare(
    `SELECT CASE WHEN pe.kind = 'ai' THEN COALESCE(pe.agent, '') END AS agent,
            ${WRITER_ID} AS personId,
            COUNT(DISTINCT pe.tab) AS pages, MAX(pe.last_at) AS lastAt
       FROM page_editors pe JOIN document_tabs dt ON dt.tab_id = pe.tab AND dt.document_id = ?
      WHERE pe.last_at > ?
      GROUP BY pe.kind = 'ai', COALESCE(pe.agent, ''), personId
      ORDER BY pages DESC, lastAt DESC, personId LIMIT ${TOP_WRITERS}`,
  )
    .bind(documentId, now - WRITERS_DAYS * DAY_MS)
    .all<WriterRow>();
  return results ?? [];
}

export type OneWriterRow = { tab: string; writer: string; lastAt: number; total: number };

/** The pages exactly one person has written (agents' rows are no second writer, and a page only agents wrote is no
 *  person's), the longest since its last edit first, and how many in all. */
export async function oneWriterRead(env: DocumentEnv, documentId: string): Promise<OneWriterRow[]> {
  const { results } = await env.DOCUMENT_DB.prepare(
    `SELECT pe.tab AS tab, MAX(CASE WHEN pe.kind <> 'ai' THEN pe.who END) AS writer,
            MAX(pe.last_at) AS lastAt, COUNT(*) OVER () AS total
       FROM page_editors pe JOIN document_tabs dt ON dt.tab_id = pe.tab AND dt.document_id = ?
      GROUP BY pe.tab
     HAVING SUM(pe.kind <> 'ai') = 1
      ORDER BY lastAt, pe.tab LIMIT ${ONE_WRITER_PAGES}`,
  )
    .bind(documentId)
    .all<OneWriterRow>();
  return results ?? [];
}

/** Every account id the two writer reads name, for the overview's one profile read. */
export const writerIds = (
  writers: readonly WriterRow[],
  one: readonly OneWriterRow[],
): string[] => [...writers.map((w) => w.personId), ...one.map((p) => p.writer)];

/** The two lists as the overview sends them: each id a name and a colour, or none; a page not in the knowledgebase
 *  left out. */
export function writingLists(read: {
  writers: readonly WriterRow[];
  one: readonly OneWriterRow[];
  titles: ReadonlyMap<string, string>;
  people: ReadonlyMap<string, KnowledgePersonShown>;
}): { writers: KnowledgeWriter[]; oneWriter: { pages: KnowledgeOneWriterPage[]; total: number } } {
  const { writers, one, titles, people } = read;
  return {
    writers: writers.map((row) => {
      const person = people.get(row.personId);
      return {
        ...(row.agent !== null ? { agent: row.agent || 'Agent' } : {}),
        ...(person ? { person } : {}),
        pages: row.pages,
        lastAt: row.lastAt,
      };
    }),
    oneWriter: {
      total: one[0]?.total ?? 0,
      pages: one.flatMap((row) => {
        const title = titles.get(row.tab);
        if (title === undefined) return [];
        const writer = people.get(row.writer);
        return [{ tab: row.tab, title, ...(writer ? { writer } : {}), lastAt: row.lastAt }];
      }),
    },
  };
}
