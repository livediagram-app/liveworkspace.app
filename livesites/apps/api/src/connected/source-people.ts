// Who put each connected source on a site (docs/specs/050-connected-content/connected-content.md "What a rule may
// publish"; blueprint reads-and-publish.md "Publishing"), in the site's own SQLite: written beside the content it is
// about, in the same batch, as the person the server settled for that write, never from anything a client sent. A save
// that changes no source writes nothing here.
//
// `source_people` holds a source to one person or several: whoever added it, whoever had it before it was last taken
// off, and nobody ('') when that can't be said. A rule may publish a source that is not live only when every one of
// them can open it (source-check.ts), so a row too many stops a publish and never lets one through.
import { reactionPersonFor } from '@liveworkspace/api-kit/collab-key';
import { sourceKeysOf } from './source-key';

/** Nobody that can be named: never an account, so it can never open anything. */
export const NOBODY = '';
// How long a source taken off keeps its people, and a trace is kept.
export const SOURCE_KEPT_MS = 30 * 24 * 60 * 60 * 1000;
// Past this many traces one row stands for every source.
export const SOURCE_TRACES_MAX = 1000;
const ANY = '*';

/** Its tables (site-schema.ts). `here`: the site shows it now. A trace is a source a live op carried, with the
 *  sender's reaction person: the room knows no id. */
export const SOURCE_PEOPLE_SCHEMA = `
CREATE TABLE IF NOT EXISTS source_people (
  source TEXT    NOT NULL,
  person TEXT    NOT NULL,
  here   INTEGER NOT NULL,
  at     INTEGER NOT NULL,
  PRIMARY KEY (source, person)
) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS source_traces (
  source TEXT    NOT NULL,
  person TEXT    NOT NULL,
  at     INTEGER NOT NULL,
  PRIMARY KEY (source, person)
) WITHOUT ROWID;
`;

/** The sources in a stored tab's body: parsed only when it may name one, and none in a body that doesn't parse. */
function sourceKeysOfData(data: string): Set<string> {
  if (!data.includes('"source"')) return new Set();
  try {
    return sourceKeysOf((JSON.parse(data) as { site?: unknown } | null)?.site);
  } catch {
    return new Set();
  }
}

const IN = (param: string) => `IN (SELECT value FROM json_each(${param}))`;

/** The one statement a write that changed the site's sources adds to its batch; none for a write that changed none.
 *  `by` null: a write with nobody behind it (a rule's revert). */
export async function sourcePeopleStatements(
  db: D1Database,
  before: unknown,
  after: unknown,
  by: string | null,
  now = Date.now(),
): Promise<D1PreparedStatement[]> {
  if (before === after) return [];
  const had = sourceKeysOf(before);
  const has = sourceKeysOf(after);
  const added = [...has].filter((k) => !had.has(k));
  const gone = [...had].filter((k) => !has.has(k));
  if (added.length === 0 && gone.length === 0) return [];
  const self = by ? await reactionPersonFor(by) : NOBODY;
  return [
    // The writer; nobody too, where another person's live op brought the source here first; those it was held to before
    // it was taken off; and those of one taken off now.
    db
      .prepare(
        `INSERT INTO source_people (source, person, here, at)
         SELECT value, ?2, 1, ?4 FROM json_each(?1)
         UNION
         SELECT a.value, '', 1, ?4 FROM json_each(?1) a
          WHERE EXISTS (SELECT 1 FROM source_traces t WHERE t.source IN (a.value, '${ANY}') AND t.person <> ?3)
         UNION
         SELECT source, person, 1, ?4 FROM source_people WHERE source ${IN('?1')}
         UNION
         SELECT source, person, 0, ?4 FROM source_people WHERE source ${IN('?5')}
         ON CONFLICT (source, person) DO UPDATE SET here = excluded.here, at = excluded.at`,
      )
      .bind(JSON.stringify(added), by ?? NOBODY, self, now, JSON.stringify(gone)),
  ];
}

/** A body another site sent for a shared tab (tab-shares.ts): what it adds was put there by nobody this site knows. */
export function sharedSourceStatements(
  db: D1Database,
  data: string,
  now: number,
): D1PreparedStatement[] {
  const keys = [...sourceKeysOfData(data)];
  if (keys.length === 0) return [];
  return [
    db
      .prepare(
        `INSERT INTO source_people (source, person, here, at)
         SELECT value, '', 1, ?2 FROM json_each(?1)
          WHERE value NOT IN (SELECT source FROM source_people WHERE here = 1)
         ON CONFLICT (source, person) DO UPDATE SET here = 1, at = excluded.at`,
      )
      .bind(JSON.stringify(keys), now),
  ];
}

/** A tab is going, or another site's body replaced it: what it showed may not be here any more, but for what `data`
 *  shows. One said to be gone that another tab still shows is only held to more people, and never dropped. */
export const sourcesMayBeGone = (
  db: D1Database,
  data = '',
  now = Date.now(),
): D1PreparedStatement =>
  db
    .prepare(`UPDATE source_people SET here = 0, at = ?1 WHERE here = 1 AND source NOT ${IN('?2')}`)
    .bind(now, JSON.stringify([...sourceKeysOfData(data)]));

/** Everyone each source is held to. */
export async function readSourcePeople(db: D1Database): Promise<Map<string, string[]>> {
  const { results } = await db
    .prepare('SELECT source, person FROM source_people')
    .all<{ source: string; person: string }>();
  const people = new Map<string, string[]>();
  for (const r of results) people.set(r.source, [...(people.get(r.source) ?? []), r.person]);
  return people;
}

/** A closed account's rows name nobody (site-anonymise.ts). */
export const forgetSourcePeople = (
  db: D1Database,
  ids: string,
  persons: string,
): D1PreparedStatement[] => [
  db
    .prepare(
      `INSERT OR IGNORE INTO source_people (source, person, here, at)
       SELECT source, '', here, at FROM source_people WHERE person ${IN('?1')}`,
    )
    .bind(ids),
  db.prepare(`DELETE FROM source_people WHERE person ${IN('?1')}`).bind(ids),
  db
    .prepare(
      `INSERT OR IGNORE INTO source_traces (source, person, at)
       SELECT source, '', at FROM source_traces WHERE person ${IN('?1')}`,
    )
    .bind(persons),
  db.prepare(`DELETE FROM source_traces WHERE person ${IN('?1')}`).bind(persons),
];

/** The daily upkeep: what the site has not shown for SOURCE_KEPT_MS, and traces as old. The stored tabs are read only
 *  when something is old enough to go. */
export async function dropOldSourcePeople(db: D1Database, now: number): Promise<void> {
  const cut = now - SOURCE_KEPT_MS;
  await db.prepare('DELETE FROM source_traces WHERE at < ?').bind(cut).run();
  const old = await db
    .prepare('SELECT 1 AS old FROM source_people WHERE here = 0 AND at < ? LIMIT 1')
    .bind(cut)
    .first<{ old: number }>();
  if (!old) return;
  const { results } = await db.prepare('SELECT data FROM tabs').all<{ data: string }>();
  const shown = new Set(results.flatMap((r) => [...sourceKeysOfData(r.data)]));
  await db
    .prepare(`DELETE FROM source_people WHERE here = 0 AND at < ?1 AND source NOT ${IN('?2')}`)
    .bind(cut, JSON.stringify([...shown]))
    .run();
}

/** The site a live op carries whole, or undefined. */
function siteOfOp(op: unknown): unknown {
  const o = op as { kind?: unknown; tab?: { site?: unknown }; patch?: { site?: unknown } } | null;
  return o?.kind === 'tab' ? o.tab?.site : o?.kind === 'tab-meta' ? o.patch?.site : undefined;
}

/** What the room has noted since its last content write, so an op that says nothing new asks nothing of storage. */
export type NotedSources = { writes: number; seen: Set<string> };
export const newNotedSources = (): NotedSources => ({ writes: -1, seen: new Set() });

/** Sources a live op carries that the site does not show yet: noted before the op reaches anyone, as an editor that
 *  takes them in may save them as its own person. `person`: the sender's reaction person, null for none. */
export function noteLiveSources(
  room: { sql: SqlStorage; writes: number; noted: NotedSources },
  op: unknown,
  person: string | null,
  now = Date.now(),
): void {
  const site = siteOfOp(op);
  if (!site) return;
  const { sql, noted } = room;
  if (noted.writes !== room.writes) {
    noted.writes = room.writes;
    noted.seen.clear();
  }
  const by = person ?? NOBODY;
  const fresh = [...sourceKeysOf(site)].filter((k) => !noted.seen.has(`${by} ${k}`));
  if (fresh.length === 0) return;
  sql.exec(
    `INSERT OR IGNORE INTO source_traces (source, person, at)
     SELECT CASE WHEN (SELECT COUNT(*) FROM source_traces) >= ${SOURCE_TRACES_MAX} THEN '${ANY}' ELSE value END, ?, ?
       FROM json_each(?) WHERE value NOT IN (SELECT source FROM source_people WHERE here = 1)`,
    by,
    now,
    JSON.stringify(fresh),
  );
  for (const k of fresh) noted.seen.add(`${by} ${k}`);
}
