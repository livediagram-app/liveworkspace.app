// What the owner's script (scripts/own-spaces.ts) asks the database, as SQL: the switches and the job's queue are rows, so
// starting and stopping need no deploy, no route and no new key (own-space-runbook.md). Built here to be tested against
// the real tables.

const PERSON = /^(user|guest)_[A-Za-z0-9_-]{1,120}$/;
const SWITCHES = ['signups', 'guests', 'job'] as const;
export type Switch = (typeof SWITCHES)[number];

/** Rows a batch may ask for at once. */
export const BATCH_MAX = 5_000;

const people = (ids: readonly string[]): string => {
  if (ids.length === 0) throw new Error('Name at least one account.');
  for (const id of ids) if (!PERSON.test(id)) throw new Error(`Not an account or guest id: ${id}`);
  return ids.map((id) => `('${id}')`).join(', ');
};
const isSwitch = (name: string): name is Switch => (SWITCHES as readonly string[]).includes(name);

export function switchSql(name: string, on: boolean, now: number): string {
  if (!isSwitch(name)) throw new Error(`Switches are ${SWITCHES.join(', ')}.`);
  return `INSERT INTO own_space_switch (name, is_on, changed_at) VALUES ('${name}', ${on ? 1 : 0}, ${now})
    ON CONFLICT (name) DO UPDATE SET is_on = excluded.is_on,
      changed_at = CASE WHEN own_space_switch.is_on = excluded.is_on THEN own_space_switch.changed_at ELSE excluded.changed_at END`;
}

export type Action = 'convert' | 'dry_run' | 'put_back';

/** Asks for these accounts by id. One part way through is left to finish. */
export const askSql = (ids: readonly string[], action: Action, now: number): string =>
  `INSERT INTO own_space_job (person_id, action, queued_at)
   SELECT column1, '${action}', ${now} FROM (VALUES ${people(ids)}) WHERE true
   ON CONFLICT (person_id) DO UPDATE SET action = excluded.action, state = 'queued', queued_at = excluded.queued_at,
     finished_at = NULL, tries = 0, error = NULL
   WHERE own_space_job.state <> 'converting'`;

/** Asks for the next `count` accounts (or guests) that have nothing asked for them yet, the oldest first. */
export function askNextSql(count: number, guests: boolean, action: Action, now: number): string {
  if (!Number.isInteger(count) || count < 1 || count > BATCH_MAX)
    throw new Error(`A batch is 1 to ${BATCH_MAX}.`);
  const from = guests
    ? 'SELECT guest_id AS id, seen_at AS at FROM guest_seen'
    : `SELECT id, createdAt AS at FROM "user" WHERE email NOT LIKE '%.invalid'`;
  return `INSERT INTO own_space_job (person_id, action, queued_at)
    SELECT id, '${action}', ${now} FROM (${from}) p
    WHERE NOT EXISTS (SELECT 1 FROM own_space o WHERE o.person_id = p.id)
      AND NOT EXISTS (SELECT 1 FROM own_space_job j WHERE j.person_id = p.id AND (j.state <> 'counted' OR '${action}' = 'dry_run'))
    ORDER BY at, id LIMIT ${count}
    ON CONFLICT (person_id) DO UPDATE SET action = excluded.action, state = 'queued', queued_at = excluded.queued_at,
      finished_at = NULL, tries = 0, error = NULL`;
}

/** Takes back what was asked for and hasn't started moving. */
export const CLEAR_SQL = `DELETE FROM own_space_job WHERE state IN ('queued', 'waiting')`;

/** Tries again what stopped after its last try. */
export const RETRY_SQL = `UPDATE own_space_job SET tries = 0, error = NULL
  WHERE tries > 0 AND state IN ('waiting', 'converting', 'queued')`;

/** How it stands: the switches, the job by state with how long an account takes, who is left, and what went wrong. */
export const STATUS_SQL = {
  switches: `SELECT name, CASE is_on WHEN 1 THEN 'on' ELSE 'off' END AS is_it,
      datetime(changed_at / 1000, 'unixepoch') AS since FROM own_space_switch ORDER BY name`,
  job: `SELECT action, state, COUNT(*) AS accounts, SUM(CASE WHEN tries > 0 THEN 1 ELSE 0 END) AS tried_again,
      ROUND(AVG(ms)) AS average_ms, MAX(ms) AS longest_ms, datetime(MIN(finished_at) / 1000, 'unixepoch') AS first_done,
      datetime(MAX(finished_at) / 1000, 'unixepoch') AS last_done
    FROM own_space_job GROUP BY action, state ORDER BY action, state`,
  left: `SELECT (SELECT COUNT(*) FROM "user" u WHERE u.email NOT LIKE '%.invalid'
        AND NOT EXISTS (SELECT 1 FROM own_space o WHERE o.person_id = u.id)) AS accounts_not_started,
      (SELECT COUNT(*) FROM guest_seen g WHERE NOT EXISTS (SELECT 1 FROM own_space o WHERE o.person_id = g.guest_id))
        AS guests_not_started,
      (SELECT COUNT(*) FROM own_space WHERE told_at IS NULL AND ready_at IS NOT NULL) AS services_to_tell`,
  // What only its owner sees, which the job leaves where it is: listed for the owner to decide on.
  alone: `SELECT person_id, json_extract(COALESCE(after, before), '$.index.alone') AS files FROM own_space_job
    WHERE json_extract(COALESCE(after, before), '$.index.alone') > 0 ORDER BY files DESC, person_id LIMIT 200`,
  problems: `SELECT person_id, action, state, tries, error FROM own_space_job
    WHERE error IS NOT NULL ORDER BY finished_at DESC, person_id LIMIT 50`,
} as const;

/** One account's counts, before and after. */
export const showSql = (id: string): string =>
  `SELECT * FROM own_space_job WHERE person_id IN (SELECT column1 FROM (VALUES ${people([id])}))`;
