// The knowledgebase's activity log, in its own SQLite (docs/specs/030-knowledgebase/sidebar-views.md "The activity
// log"): what changed on which page, by whom, for the sidebar's Recent. Written where a change is already noted for
// watchers (watch-notes.ts), and where a page is verified or agents suggest edits, whether or not anybody watches.
// Never in a page's body and never an edit, so it writes through the database that notes nothing (knowledgeDb).
//
// A person's saves of one page within an hour fold into one row, as the Inbox's updates do. A row keeps who by their
// id and, where the writer already knew it, their name; a person's name is otherwise read when the log is, so a save
// never waits on a profile. Kept ACTIVITY_KEPT_DAYS and ACTIVITY_ROWS_MAX rows at most; a page deleted for good takes
// its rows with it.
import { cutText } from '@liveknowledge/document';
import {
  ACTIVITY_KEPT_DAYS,
  ACTIVITY_PAGE,
  ACTIVITY_PAGE_MAX,
  ACTIVITY_ROWS_MAX,
  isActivityKind,
  type ActivityKind,
} from '@liveknowledge/api-schema';
import type { DocumentEnv } from '../types';
import { knowledgeDb } from './knowledge-db';

type Exec = (query: string) => unknown;

/** The schema step (document-schema.ts V51). Additive, IF NOT EXISTS. */
export function pageActivitySchemaStep(exec: Exec): void {
  exec(`CREATE TABLE IF NOT EXISTS page_activity (
    id INTEGER PRIMARY KEY, tab TEXT NOT NULL, tab_name TEXT NOT NULL, kind TEXT NOT NULL,
    actor_id TEXT NOT NULL, actor_name TEXT NOT NULL DEFAULT '', agent TEXT NOT NULL DEFAULT '',
    count INTEGER NOT NULL DEFAULT 1, first_at INTEGER NOT NULL, at INTEGER NOT NULL
  )`);
  exec('CREATE INDEX IF NOT EXISTS page_activity_at ON page_activity (at)');
  exec(
    'CREATE INDEX IF NOT EXISTS page_activity_fold ON page_activity (tab, kind, actor_id, first_at)',
  );
  exec(`CREATE TRIGGER IF NOT EXISTS page_activity_tab_removed AFTER DELETE ON tabs
    BEGIN DELETE FROM page_activity WHERE tab = OLD.id; END`);
}

/** How long a row stays open to the same person's next change of the same kind to the same page. */
export const ACTIVITY_FOLD_MS = 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
/** The longest name a row keeps. */
const NAME_MAX = 200;
/** The kinds that fold: a burst of saves, a stream of suggestions. A decision or a move is a row of its own. */
const FOLDS: ReadonlySet<ActivityKind> = new Set(['saved', 'suggested']);

/** Who made a change: a person's id (an agent's is its token's person), with the agent's name when it was one, and
 *  the person's name where the caller already holds it. */
export type ActivityWho = { id: string; agent?: string | undefined; name?: string | undefined };

type ActivityNote = {
  tabs: readonly string[];
  kind: ActivityKind;
  who: ActivityWho;
  /** How many changes this is (edits suggested at once); 1 by default. */
  count?: number;
  now?: number;
};

// The newest row of this person's, of this kind, to this page, still open to folding.
const OPEN_ROW = `SELECT id FROM page_activity WHERE tab = ?1 AND kind = ?2 AND actor_id = ?3 AND agent = ?4
  AND first_at > ?5 ORDER BY first_at DESC LIMIT 1`;

/** Note a change to each of these pages in the log, in one transaction with its prune: a save's note is one more
 *  write and never a read first. Never throws: a failure is logged and the write it follows stands. */
export async function noteActivity(env: DocumentEnv, note: ActivityNote): Promise<void> {
  if (note.tabs.length === 0 || !note.who.id) return;
  try {
    const now = note.now ?? Date.now();
    const count = Math.max(1, Math.floor(note.count ?? 1));
    const agent = cutText((note.who.agent ?? '').trim(), NAME_MAX);
    const name = cutText((note.who.name ?? '').trim(), NAME_MAX);
    const folds = FOLDS.has(note.kind);
    const since = folds ? now - ACTIVITY_FOLD_MS : now + 1;
    const db = knowledgeDb(env);
    const statements = [...new Set(note.tabs)].flatMap((tab) => [
      // Folded into the open row, where there is one (never for a kind that does not fold: `since` is past `now`)...
      db
        .prepare(
          `UPDATE page_activity SET count = count + ?6, at = ?7,
             tab_name = COALESCE((SELECT substr(name, 1, ${NAME_MAX}) FROM tabs WHERE id = ?1), tab_name),
             actor_name = CASE WHEN ?8 = '' THEN actor_name ELSE ?8 END
           WHERE id = (${OPEN_ROW})`,
        )
        .bind(tab, note.kind, note.who.id, agent, since, count, now, name),
      // ...else a row of its own, named as the page is now.
      db
        .prepare(
          `INSERT INTO page_activity (tab, tab_name, kind, actor_id, actor_name, agent, count, first_at, at)
           SELECT ?1, COALESCE((SELECT substr(name, 1, ${NAME_MAX}) FROM tabs WHERE id = ?1), ''), ?2, ?3, ?8, ?4,
                  ?6, ?7, ?7
            WHERE NOT EXISTS (${OPEN_ROW})`,
        )
        .bind(tab, note.kind, note.who.id, agent, since, count, now, name),
    ]);
    await db.batch([...statements, ...pruneActivity(env, now)]);
  } catch (error) {
    console.warn('[activity] note failed', { kind: note.kind, error: String(error) });
  }
}

/** The prune that follows each note: rows past the kept days, then all but the newest ACTIVITY_ROWS_MAX. */
function pruneActivity(env: DocumentEnv, now: number) {
  const db = knowledgeDb(env);
  return [
    db.prepare('DELETE FROM page_activity WHERE at < ?').bind(now - ACTIVITY_KEPT_DAYS * DAY_MS),
    db
      .prepare(
        `DELETE FROM page_activity WHERE id <= (SELECT id FROM page_activity ORDER BY id DESC LIMIT 1 OFFSET ?)`,
      )
      .bind(ACTIVITY_ROWS_MAX),
  ];
}

export type ActivityRow = {
  id: number;
  tab: string;
  tabName: string;
  kind: ActivityKind;
  actorId: string;
  actorName: string;
  agent: string;
  count: number;
  at: number;
};

type StoredRow = {
  id: number;
  tab: string;
  tab_name: string;
  kind: string;
  actor_id: string;
  actor_name: string;
  agent: string;
  count: number;
  at: number;
};

/** A limit as asked, held to 1..ACTIVITY_PAGE_MAX; ACTIVITY_PAGE when absent or not a number. */
export function activityLimitOf(raw: string | null): number {
  const n = raw === null ? NaN : Number(raw);
  if (!Number.isFinite(n)) return ACTIVITY_PAGE;
  return Math.min(ACTIVITY_PAGE_MAX, Math.max(1, Math.floor(n)));
}

/** The log, newest first: `limit` rows from before `before` (ms, exclusive; with `beforeId`, that moment's rows under
 *  that one too, since a page deleted with its subpages notes them all at one moment), and whether older ones exist.
 *  Rows of a kind this build does not know are left out. */
export async function readActivity(
  env: DocumentEnv,
  {
    before,
    beforeId = 0,
    limit,
    now = Date.now(),
  }: { before?: number | undefined; beforeId?: number; limit: number; now?: number },
): Promise<{ rows: ActivityRow[]; more: boolean }> {
  const since = now - ACTIVITY_KEPT_DAYS * DAY_MS;
  const until = before !== undefined && Number.isFinite(before) ? before : Number.MAX_SAFE_INTEGER;
  const { results } = await knowledgeDb(env)
    .prepare(
      `SELECT id, tab, tab_name, kind, actor_id, actor_name, agent, count, at FROM page_activity
         WHERE at >= ?1 AND at <= ?2 AND (at < ?2 OR id < ?3) ORDER BY at DESC, id DESC LIMIT ?4`,
    )
    .bind(since, until, Number.isFinite(beforeId) ? beforeId : 0, limit + 1)
    .all<StoredRow>();
  const stored = results ?? [];
  const rows: ActivityRow[] = [];
  for (const row of stored.slice(0, limit)) {
    if (!isActivityKind(row.kind)) continue;
    rows.push({
      id: row.id,
      tab: row.tab,
      tabName: row.tab_name,
      kind: row.kind,
      actorId: row.actor_id,
      actorName: row.actor_name,
      agent: row.agent,
      count: row.count,
      at: row.at,
    });
  }
  return { rows, more: stored.length > limit };
}
