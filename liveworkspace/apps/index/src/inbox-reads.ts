// The Inbox's read state (liveworkspace/docs/specs/004-index/inbox-reading.md "Read and unread", blueprint inbox.md
// "Read state"): each person's read rows by key, at the row's time when it was read (0: marked unread), their last
// Mark All Read, and their Done and Snooze marks. Kept here so a row read, done or snoozed in one app reads so in every
// other, and on every device.
//
//   PUT /inbox/read   { read?: [{ key, at }], unread?: [key], all?: true,
//                       done?: [{ key, at }], undone?: [key], snooze?: [{ key, until }], unsnooze?: [key] }
//                     → 204, an account's alone
//
// Done and Snooze share `inbox_reads` with plain entries, under `done|<key>` (at: the row's time when it was done) and
// `snooze|<key>` (at: until when). Every row key starts with one letter and a colon (inbox-keys.ts), so no plain key
// starts with either prefix; one that does is refused. `GET /inbox` answers `read` (inboxReadOf) from two statements in
// its own batch (readStateStatements).

import {
  INBOX_READ_BATCH_MAX,
  INBOX_READS_MAX,
  INBOX_ROW_KEY_MAX,
  INBOX_SNOOZE_MAX_MS,
  type InboxReadState,
} from '@liveworkspace/index-client';
import type { Person } from './auth';
import type { PersonContext } from './context';
import { badRequest, forbidden, noContent, notFound, readObject } from './http';

/** Whether the person keeps read state here: an account in person, never a guest, an app, the Drive mirror or an
 *  export acting for them. */
export const keepsReadState = (person: Person): boolean =>
  person.kind === 'account' && !person.app && !person.drive && !person.export;

const DONE = 'done|';
const SNOOZE = 'snooze|';
// An entry that is a Done or Snooze mark, over `inbox_reads`: LIKE takes `|` as itself.
const IS_MARK = `(row_key LIKE '${DONE}%' OR row_key LIKE '${SNOOZE}%')`;

const isKey = (v: unknown): v is string =>
  typeof v === 'string' &&
  v.length > 0 &&
  v.length <= INBOX_ROW_KEY_MAX &&
  !v.startsWith(DONE) &&
  !v.startsWith(SNOOZE);
const isTime = (v: unknown): v is number =>
  typeof v === 'number' && Number.isSafeInteger(v) && v >= 0;

type Timed = { key: string; at: number };
type ReadBody = {
  read: Timed[];
  unread: string[];
  all: boolean;
  done: Timed[];
  undone: string[];
  // `at`: until when.
  snooze: Timed[];
  unsnooze: string[];
};

// A list of `{ key, <time> }` (at most INBOX_READ_BATCH_MAX), or null for a malformed one.
function timedOf(
  value: unknown,
  field: 'at' | 'until',
  ok: (t: number) => boolean,
): Timed[] | null {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > INBOX_READ_BATCH_MAX) return null;
  const rows: Timed[] = [];
  for (const r of value as unknown[]) {
    const row = r as Record<string, unknown> | null;
    if (!row || typeof row !== 'object' || !isKey(row.key)) return null;
    const t = row[field];
    if (!isTime(t) || !ok(t)) return null;
    rows.push({ key: row.key, at: t });
  }
  return rows;
}

// A list of keys (at most INBOX_READ_BATCH_MAX), or null for a malformed one.
const keysOf = (value: unknown): string[] | null =>
  value === undefined
    ? []
    : Array.isArray(value) && value.length <= INBOX_READ_BATCH_MAX && value.every(isKey)
      ? (value as string[])
      : null;

/** A change's body, or null for a malformed one (a bad key or time, a Snooze past INBOX_SNOOZE_MAX_MS from `now`, too
 *  many, nothing asked). */
export function parseReadChange(
  value: Record<string, unknown> | null,
  now = Date.now(),
): ReadBody | null {
  if (!value) return null;
  if (value.all !== undefined && value.all !== true) return null;
  const read = timedOf(value.read, 'at', () => true);
  const done = timedOf(value.done, 'at', () => true);
  const snooze = timedOf(value.snooze, 'until', (t) => t <= now + INBOX_SNOOZE_MAX_MS);
  const unread = keysOf(value.unread);
  const undone = keysOf(value.undone);
  const unsnooze = keysOf(value.unsnooze);
  if (!read || !done || !snooze || !unread || !undone || !unsnooze) return null;
  const all = value.all === true;
  const asked = [read, unread, done, undone, snooze, unsnooze].some((list) => list.length > 0);
  if (!all && !asked) return null;
  return { read, unread, all, done, undone, snooze, unsnooze };
}

export async function handleInboxRead(ctx: PersonContext): Promise<Response> {
  const { request, env, person } = ctx;
  if (request.method !== 'PUT') return notFound();
  if (!keepsReadState(person)) return forbidden();
  const change = parseReadChange(await readObject(request));
  if (!change) return badRequest('invalid_read');
  const db = env.INDEX_DB;
  const now = Date.now();
  const statements: D1PreparedStatement[] = [];
  if (change.all) {
    // Mark All Read: the plain entries go; Done and Snooze stay.
    statements.push(
      db.prepare(`DELETE FROM inbox_reads WHERE person_id = ? AND NOT ${IS_MARK}`).bind(person.id),
      db
        .prepare(
          `INSERT INTO inbox_read_marks (person_id, before) VALUES (?1, ?2)
           ON CONFLICT (person_id) DO UPDATE SET before = MAX(before, excluded.before)`,
        )
        .bind(person.id, now),
    );
  }
  // Rows set at a time (`at`), each under its prefix; `newer` keeps the later of the held time and the new one.
  const upsert = (rows: Timed[], prefix: string, newer: boolean) => {
    if (rows.length === 0) return;
    statements.push(
      db
        .prepare(
          `INSERT INTO inbox_reads (person_id, row_key, at, read_at)
           SELECT ?1, ?4 || json_extract(value, '$.key'), json_extract(value, '$.at'), ?2 FROM json_each(?3) WHERE true
           ON CONFLICT (person_id, row_key) DO UPDATE SET
             at = ${newer ? 'MAX(at, excluded.at)' : 'excluded.at'}, read_at = excluded.read_at`,
        )
        .bind(person.id, now, JSON.stringify(rows), prefix),
    );
  };
  const remove = (keys: string[], prefix: string) => {
    if (keys.length === 0) return;
    statements.push(
      db
        .prepare(
          `DELETE FROM inbox_reads WHERE person_id = ?1
           AND row_key IN (SELECT ?3 || value FROM json_each(?2))`,
        )
        .bind(person.id, JSON.stringify(keys), prefix),
    );
  };
  // A row read at a time is never moved back by an older one; a held unread (0) gives way.
  upsert(change.read, '', true);
  if (change.unread.length > 0) {
    statements.push(
      db
        .prepare(
          `INSERT INTO inbox_reads (person_id, row_key, at, read_at)
           SELECT ?1, value, 0, ?2 FROM json_each(?3) WHERE true
           ON CONFLICT (person_id, row_key) DO UPDATE SET at = 0, read_at = excluded.read_at`,
        )
        .bind(person.id, now, JSON.stringify(change.unread)),
    );
  }
  // Done at the row's time, never moved back; a Snooze takes the new time, sooner or later.
  upsert(change.done, DONE, true);
  remove(change.undone, DONE);
  upsert(change.snooze, SNOOZE, false);
  remove(change.unsnooze, SNOOZE);
  // The newest INBOX_READS_MAX plain entries are kept, and apart from them the newest INBOX_READS_MAX marks.
  for (const kind of [`NOT ${IS_MARK}`, IS_MARK]) {
    statements.push(
      db
        .prepare(
          `DELETE FROM inbox_reads WHERE person_id = ?1 AND ${kind} AND row_key NOT IN (
             SELECT row_key FROM inbox_reads WHERE person_id = ?1 AND ${kind} ORDER BY read_at DESC LIMIT ?2)`,
        )
        .bind(person.id, INBOX_READS_MAX),
    );
  }
  await db.batch(statements);
  return noContent();
}

/** The two reads `GET /inbox` adds to its batch for a person who keeps read state: their mark, and their newest
 *  entries (the newest INBOX_READS_MAX plain ones and the newest INBOX_READS_MAX Done and Snooze marks). */
export function readStateStatements(db: D1Database, personId: string): D1PreparedStatement[] {
  return [
    db.prepare('SELECT before FROM inbox_read_marks WHERE person_id = ?').bind(personId),
    db
      .prepare(
        `SELECT row_key, at FROM (SELECT row_key, at FROM inbox_reads WHERE person_id = ?1 AND NOT ${IS_MARK}
           ORDER BY read_at DESC LIMIT ?2)
         UNION ALL
         SELECT row_key, at FROM (SELECT row_key, at FROM inbox_reads WHERE person_id = ?1 AND ${IS_MARK}
           ORDER BY read_at DESC LIMIT ?2)`,
      )
      .bind(personId, INBOX_READS_MAX),
  ];
}

/** The answer's `read`: the mark, and the entries, Done and Snooze of the rows listed (`keys`) alone, so it stays the
 *  list's size; `done` and `snoozed` only when some listed row has one. */
export function inboxReadOf(
  mark: readonly Record<string, unknown>[],
  entries: readonly Record<string, unknown>[],
  keys: readonly string[],
): InboxReadState {
  const listed = new Set(keys);
  const at: Record<string, number> = {};
  const done: Record<string, number> = {};
  const snoozed: Record<string, number> = {};
  for (const e of entries) {
    const entry = e.row_key as string;
    const [into, key] = entry.startsWith(DONE)
      ? [done, entry.slice(DONE.length)]
      : entry.startsWith(SNOOZE)
        ? [snoozed, entry.slice(SNOOZE.length)]
        : [at, entry];
    if (listed.has(key)) into[key] = e.at as number;
  }
  const before = mark[0]?.before;
  return {
    before: typeof before === 'number' ? before : 0,
    at,
    ...(Object.keys(done).length > 0 ? { done } : {}),
    ...(Object.keys(snoozed).length > 0 ? { snoozed } : {}),
  };
}
