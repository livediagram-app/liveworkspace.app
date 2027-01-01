// What each rule has up (docs/specs/040-publishing/timed-changes.md "The layer"; blueprint timed-changes.md "The
// store"): one row a rule in the site's own storage. A row outlives the run that made it, so a change comes down by
// its own end whatever has become of the rule, the month's runs or the engine.
import { partKey, type TimedPart } from '@livesites/design/site';
import { ensurePublishSchema } from '../publish-schema';

/** `waiting`: its time came while the site could not take it. `raising`: its publish failed and is tried again. `up`:
 *  it shows. `lowering`: it should be down and its publish failed. `down`, `missed`: over. */
export type TimedPhase = 'waiting' | 'raising' | 'up' | 'lowering' | 'down' | 'missed';

export type TimedRecord = {
  rule: string;
  phase: TimedPhase;
  /** The order it went up in. */
  seq: number;
  /** When it next needs looking at; null for never. */
  due: number | null;
  name: string;
  by: string | null;
  byName: string | null;
  /** The rule as it was when this was taken from it (its edit stamp). */
  editedAt: number;
  /** The moment it answers: an On a Date's start, or when its rule ran. */
  moment: number;
  until: number | null;
  parts: TimedPart[];
  /** The parts a person has taken back (Show Mine Now). */
  mine?: string[];
  /** Those the published site no longer has. */
  gone?: string[];
  /** Whether its runs were taken. */
  paid?: true;
  upAt?: number;
  downAt?: number;
  failedAt?: number;
  tries?: number;
  reason?: string;
  waits?: 'not_live' | 'no_copy';
  mailedAt?: number;
  /** New words for what is up already, whose publish failed: tried again while the old ones stay. */
  pending?: { parts: TimedPart[]; yes?: true };
  /** It came down because its rule was turned off, so turning it on puts it up again. */
  off?: true;
  /** Words a person said yes to: a run takes no others. */
  yes?: true;
};

type Row = { rule: string; phase: TimedPhase; seq: number; due: number | null; body: string };
const recordOf = (row: Row): TimedRecord => ({
  ...(JSON.parse(row.body) as Omit<TimedRecord, 'rule' | 'phase' | 'seq' | 'due'>),
  rule: row.rule,
  phase: row.phase,
  seq: Number(row.seq),
  due: row.due === null ? null : Number(row.due),
});

export async function timedRecords(db: D1Database): Promise<TimedRecord[]> {
  await ensurePublishSchema(db);
  const { results } = await db.prepare('SELECT * FROM publish_timed ORDER BY seq').all<Row>();
  return results.map(recordOf);
}

export async function timedRecord(db: D1Database, rule: string): Promise<TimedRecord | null> {
  await ensurePublishSchema(db);
  const row = await db
    .prepare('SELECT * FROM publish_timed WHERE rule = ?')
    .bind(rule)
    .first<Row>();
  return row ? recordOf(row) : null;
}

export async function keepTimed(db: D1Database, record: TimedRecord): Promise<void> {
  const { rule, phase, seq, due, ...body } = record;
  await db
    .prepare(
      `INSERT INTO publish_timed (rule, phase, seq, due, body) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT (rule) DO UPDATE SET phase = excluded.phase, seq = excluded.seq, due = excluded.due,
         body = excluded.body`,
    )
    .bind(rule, phase, seq, due, JSON.stringify(body))
    .run();
}

export const dropTimed = (db: D1Database, rule: string): Promise<unknown> =>
  db.prepare('DELETE FROM publish_timed WHERE rule = ?').bind(rule).run();

export async function nextSeq(db: D1Database): Promise<number> {
  const row = await db
    .prepare('SELECT COALESCE(MAX(seq), 0) + 1 AS n FROM publish_timed')
    .first<{ n: number }>();
  return Number(row?.n ?? 1);
}

/** Whether visitors should see it at `now`: it is up and its end is still ahead. */
export const isUp = (r: TimedRecord, now: number): boolean =>
  r.phase === 'up' && (r.until === null || r.until > now);

/** What of it is laid over the site: all but what a person took back. */
export const layersOf = (r: TimedRecord): TimedPart[] =>
  r.parts.filter((p) => !r.mine?.includes(partKey(p)));

/** Everything up at `now`, in the order it went up. */
export async function partsUp(db: D1Database, now: number): Promise<TimedPart[]> {
  return (await timedRecords(db)).filter((r) => isUp(r, now)).flatMap(layersOf);
}
