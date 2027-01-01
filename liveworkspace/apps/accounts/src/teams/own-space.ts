// A person's own space (liveworkspace/docs/specs/003-accounts/own-space.md): making it, naming it, and which one it is
// (`own_space`). It is an ordinary space in every other way, so everything else about it is the rest of teams/.
//
// Until an account is converted it has none, and its My Work is what my-work.ts says. The mark `team.madeForPerson` tells
// the two apart; the id never does.

import { myWorkId } from '@liveworkspace/api-schema/my-work';
import { BUMP, REV } from './shared.ts';

/** A guest's space's name, and an account's until it has a first name to go by. */
export const GUEST_SPACE_NAME = 'My Work';
export const UNNAMED_SPACE = 'My Space';

/** How long after a space is made every token minted before it has run out: an access token's 15 minutes, and room for
 *  clocks and a request already under way. */
export const TOKENS_RUN_OUT_MS = 20 * 60 * 1000;

/** The own space of `person` (an SQL expression), as SQL: null when they have none. */
export const OWN_SPACE_OF = (person: string) =>
  `(SELECT os.space_id FROM own_space os WHERE os.person_id = ${person})`;

/** Whether the team `t` is `person`'s own, as SQL: their own space, or their My Work from before it was one. */
export const IS_OWN = (t: string, person: string) =>
  `(${t}.id IS ${OWN_SPACE_OF(person)} OR (${t}.id = 'my_' || ${person} AND ${t}.madeForPerson = 0))`;

/** The first word of the name people see for the account `person` (an SQL expression), as SQL; null with no name. */
const FIRST_NAME_OF = (
  person: string,
) => `(SELECT substr(NULLIF(trim(COALESCE(NULLIF(p.name, ''), u.name, '')), ''), 1,
    instr(trim(COALESCE(NULLIF(p.name, ''), u.name, '')) || ' ', ' ') - 1)
  FROM "user" u LEFT JOIN profile p ON p.owner_id = u.id WHERE u.id = ${person})`;
const NAME_OF = (person: string) =>
  `COALESCE(substr(${FIRST_NAME_OF(person)}, 1, 72) || '’s Space', '${UNNAMED_SPACE}')`;
const FIRST_NAME = FIRST_NAME_OF('?1');
const NAME = NAME_OF('?1');

// A space `person` is in and that is open, as SQL, for what follows it to narrow.
const IN_A_SPACE = (person: string) =>
  `SELECT 1 FROM team_member im JOIN team it ON it.id = im.teamId
   WHERE im.userId = ${person} AND im.status = 'joined' AND it.deletedAt IS NULL`;

/** Whether `person` has a space besides `team`, as SQL (ending-a-space.md "The last space"): one they have joined, or a My
 *  Work not converted yet, which is always there. For the write that takes `team` from them, never a read before it. */
export const HAS_ANOTHER_SPACE = (person: string, team: string) =>
  `(NOT EXISTS (SELECT 1 FROM own_space ho WHERE ho.person_id = ${person})
    OR EXISTS (${IN_A_SPACE(person)} AND it.id <> ${team}))`;

/** Whether `person` is joined to the open space `team`, as SQL. */
export const IS_IN = (person: string, team: string) =>
  `EXISTS (${IN_A_SPACE(person)} AND it.id = ${team})`;

export interface OwnSpace {
  person_id: string;
  space_id: string;
  named: number;
  made_at: number;
  ready_at: number | null;
  told_at: number | null;
  renamed_at: number | null;
  name_seen_at: number | null;
}

export const readOwnSpace = (db: D1Database, personId: string): Promise<OwnSpace | null> =>
  db.prepare('SELECT * FROM own_space WHERE person_id = ?').bind(personId).first<OwnSpace>();

type Guard = { sql: string; args: unknown[] };

/**
 * The statements that give the account `personId` a space of its own, `spaceId`: the space, them as its first admin, and
 * the pointer. A My Work already shared becomes it, with everyone in it as they are. Run again, they change nothing.
 * `guard` holds only when they should (someone was removed a statement ago).
 */
export function ownSpaceStatements(
  db: D1Database,
  personId: string,
  spaceId: string,
  options: { now: number; readyAt: number | null; renamed?: boolean; guard?: Guard },
): D1PreparedStatement[] {
  const { now, readyAt } = options;
  const guard = options.guard ?? { sql: '1', args: [] };
  const account = `EXISTS (SELECT 1 FROM "user" WHERE id = ?1)`;
  // `?` after numbered parameters take the numbers that follow them.
  return [
    db.prepare(BUMP),
    db
      .prepare(
        `INSERT INTO team (id, name, organisation, organisationId, createdAt, updatedAt, rev, madeForPerson)
         SELECT ?2, ${NAME}, NULL, NULL, ?3, ?3, ${REV}, 1 WHERE ${account} AND ${guard.sql}
         ON CONFLICT (id) DO UPDATE SET name = excluded.name, updatedAt = excluded.updatedAt, rev = excluded.rev,
           madeForPerson = 1
         WHERE team.madeForPerson = 0 AND team.deletedAt IS NULL AND team.organisationId IS NULL`,
      )
      .bind(personId, spaceId, now, ...guard.args),
    db.prepare(BUMP),
    db
      .prepare(
        `INSERT INTO team_member (id, teamId, userId, email, role, status, invitedBy, createdAt, updatedAt, rev)
         SELECT ?2, ?3, ?1, COALESCE((SELECT CASE WHEN emailVerified = 1 THEN lower(email) END FROM "user" WHERE id = ?1),
           ?1 || '@account.invalid'), 'admin', 'joined', NULL, ?4, ?4, ${REV}
         WHERE ${account} AND EXISTS (SELECT 1 FROM team WHERE id = ?3 AND deletedAt IS NULL)
           AND NOT EXISTS (SELECT 1 FROM own_space WHERE person_id = ?1 AND space_id = ?3)
           AND NOT EXISTS (SELECT 1 FROM team_member WHERE teamId = ?3 AND userId = ?1 AND status = 'joined')
           AND ${guard.sql}`,
      )
      .bind(personId, crypto.randomUUID(), spaceId, now, ...guard.args),
    db
      .prepare(
        `INSERT INTO own_space (person_id, space_id, named, made_at, ready_at, renamed_at)
         SELECT ?1, ?2, ${FIRST_NAME} IS NOT NULL, ?3, ?4, ?5
         WHERE EXISTS (SELECT 1 FROM team_member WHERE teamId = ?2 AND userId = ?1 AND status = 'joined')
           AND ${guard.sql}
         ON CONFLICT (person_id) DO UPDATE SET space_id = excluded.space_id, named = excluded.named,
           ready_at = COALESCE(own_space.ready_at, excluded.ready_at), told_at = NULL,
           renamed_at = NULL, name_seen_at = NULL
         WHERE own_space.space_id <> excluded.space_id`,
      )
      .bind(personId, spaceId, now, readyAt, options.renamed ? now : null, ...guard.args),
  ];
}

/** For the batch in which people stop being in the space `spaceId`, after they have: whoever has it as their own and is no
 *  longer in it has another id reserved for their own from now on, which no space has yet. So nothing made for them lands in
 *  a space they are out of (blueprints/ending-a-space.md "The pointer never dangles"). */
export const pointAwayStatement = (
  db: D1Database,
  spaceId: string,
  now: number,
): D1PreparedStatement =>
  db
    .prepare(
      `UPDATE own_space SET space_id = lower(hex(randomblob(16))), ready_at = COALESCE(ready_at, ?2), told_at = NULL,
         renamed_at = NULL, name_seen_at = NULL
       WHERE space_id = ?1 AND substr(person_id, 1, 5) = 'user_' AND NOT ${IS_IN('own_space.person_id', '?1')}`,
    )
    .bind(spaceId, now);

/** Makes the space reserved for each of the people `who` names (SQL whose binds are `?1` and up) that has no `team` yet:
 *  the space under its id, and them as its admin. Every service knows the id already, so there is nobody to tell. */
function makeReservedStatements(
  db: D1Database,
  who: Guard,
  now: number,
  when = '1',
): D1PreparedStatement[] {
  const at = `?${who.args.length + 1}`;
  const theirs = `os.person_id IN (${who.sql}) AND EXISTS (SELECT 1 FROM "user" WHERE id = os.person_id)`;
  return [
    db.prepare(BUMP),
    db
      .prepare(
        `INSERT INTO team (id, name, organisation, organisationId, createdAt, updatedAt, rev, madeForPerson)
         SELECT os.space_id, ${NAME_OF('os.person_id')}, NULL, NULL, ${at}, ${at}, ${REV}, 1 FROM own_space os
         WHERE ${theirs} AND NOT EXISTS (SELECT 1 FROM team WHERE id = os.space_id) AND ${when}`,
      )
      .bind(...who.args, now),
    db.prepare(BUMP),
    db
      .prepare(
        `INSERT INTO team_member (id, teamId, userId, email, role, status, invitedBy, createdAt, updatedAt, rev)
         SELECT lower(hex(randomblob(16))), os.space_id, os.person_id,
           COALESCE((SELECT CASE WHEN emailVerified = 1 THEN lower(email) END FROM "user" WHERE id = os.person_id),
             os.person_id || '@account.invalid'), 'admin', 'joined', NULL, ${at}, ${at}, ${REV} FROM own_space os
         WHERE ${theirs} AND EXISTS (SELECT 1 FROM team WHERE id = os.space_id AND deletedAt IS NULL AND createdAt = ${at})
           AND NOT EXISTS (SELECT 1 FROM team_member WHERE teamId = os.space_id)`,
      )
      .bind(...who.args, now),
    // As a space made at sign-up: with no name to go by yet, it takes the first they give.
    db
      .prepare(
        `UPDATE own_space AS os SET named = ${FIRST_NAME_OF('os.person_id')} IS NOT NULL
         WHERE os.person_id IN (${who.sql}) AND EXISTS (SELECT 1 FROM team WHERE id = os.space_id AND createdAt = ${at})`,
      )
      .bind(...who.args, now),
  ];
}

/** For the end of a batch that takes a space from people: each of those `who` names left with none at all gets a new, empty
 *  one of their own, over and above the cap. */
export const spacesForThoseWithNone = (
  db: D1Database,
  who: Guard,
  now: number,
): D1PreparedStatement[] =>
  makeReservedStatements(db, who, now, `NOT EXISTS (${IN_A_SPACE('os.person_id')})`);

/** For the batch in which people stopped being in the space `spaceId` at `now`, after they have: whose own it was, and a
 *  space for each of them left with none. Nobody having left, it changes nothing. */
export const afterLeavingStatements = (
  db: D1Database,
  spaceId: string,
  now: number,
): D1PreparedStatement[] => [
  pointAwayStatement(db, spaceId, now),
  ...spacesForThoseWithNone(
    db,
    {
      sql: `SELECT wm.userId FROM team_member wm WHERE wm.teamId = ?1 AND wm.status = 'removed' AND wm.updatedAt = ?2
        AND wm.userId IS NOT NULL`,
      args: [spaceId, now],
    },
    now,
  ),
];

/** Those of `ids` that are converted, each with their own space, made now where they had none (files are due to them). */
export async function makeOwnSpaces(
  db: D1Database,
  ids: readonly string[],
  now = Date.now(),
): Promise<{ personId: string; spaceId: string }[]> {
  const asked = JSON.stringify(ids.filter((id) => id.startsWith('user_')));
  const read = db
    .prepare(
      `SELECT o.person_id AS personId, o.space_id AS spaceId, t.id AS made FROM own_space o
       JOIN "user" u ON u.id = o.person_id LEFT JOIN team t ON t.id = o.space_id
       WHERE o.person_id IN (SELECT value FROM json_each(?))`,
    )
    .bind(asked);
  type Row = { personId: string; spaceId: string; made: string | null };
  let { results } = await read.all<Row>();
  if (results.some((row) => row.made === null)) {
    await db.batch(
      makeReservedStatements(db, { sql: 'SELECT value FROM json_each(?1)', args: [asked] }, now),
    );
    ({ results } = await read.all<Row>());
  }
  return results.map(({ personId, spaceId }) => ({ personId, spaceId }));
}

/** Whoever has one of `ids` reserved for them: something is held under it, so it is theirs to have. */
export async function reservedFor(db: D1Database, ids: readonly string[]): Promise<string[]> {
  const { results } = await db
    .prepare(
      `SELECT o.person_id AS id FROM own_space o WHERE o.space_id IN (SELECT value FROM json_each(?))
         AND substr(o.person_id, 1, 5) = 'user_' AND NOT EXISTS (SELECT 1 FROM team WHERE id = o.space_id)`,
    )
    .bind(JSON.stringify(ids))
    .all<{ id: string }>();
  return results.map((row) => row.id);
}

/** The people once in `spaceId` whose own space the services are still to hear of. */
export async function untoldOf(db: D1Database, spaceId: string): Promise<string[]> {
  const { results } = await db
    .prepare(
      `SELECT DISTINCT o.person_id AS id FROM own_space o JOIN team_member m ON m.userId = o.person_id
       WHERE m.teamId = ? AND o.told_at IS NULL AND o.ready_at IS NOT NULL`,
    )
    .bind(spaceId)
    .all<{ id: string }>();
  return results.map((row) => row.id);
}

/** Whether `person` may stop being in `team`, as SQL: they aren't in it (an organisation's admin), or have another. */
export const MAY_LOSE = (person: string, team: string) =>
  `(NOT ${IS_IN(person, team)} OR ${HAS_ANOTHER_SPACE(person, team)})`;

/** A guest's: nobody is a member of it, as a guest has no account to be one with, so nobody else ever reaches it. */
export function guestSpaceStatements(
  db: D1Database,
  guestId: string,
  now: number,
  guard: Guard = { sql: '1', args: [] },
): D1PreparedStatement[] {
  const id = myWorkId(guestId);
  return [
    db.prepare(BUMP),
    db
      .prepare(
        `INSERT INTO team (id, name, organisation, organisationId, createdAt, updatedAt, rev, madeForPerson)
         SELECT ?1, '${GUEST_SPACE_NAME}', NULL, NULL, ?2, ?2, ${REV}, 1 WHERE ${guard.sql}
         ON CONFLICT (id) DO NOTHING`,
      )
      .bind(id, now, ...guard.args),
    db
      .prepare(
        `INSERT INTO own_space (person_id, space_id, named, made_at, ready_at) SELECT ?1, ?2, 1, ?3, ?3 WHERE ${guard.sql}
         ON CONFLICT (person_id) DO NOTHING`,
      )
      .bind(guestId, id, now, ...guard.args),
  ];
}

/** Guests' spaces go for good: their work is in an account now, or the guest can never come back. `ids`: SQL naming the
 *  guests. The row goes rather than being marked deleted: a deleted space's work is handed back, and there is none. */
export const endGuestSpaces = (
  db: D1Database,
  ids: string,
  args: unknown[],
): D1PreparedStatement[] => [
  db
    .prepare(
      `DELETE FROM team WHERE id IN (SELECT space_id FROM own_space WHERE person_id ${ids})
         AND substr(id, 1, 9) = 'my_guest_'`,
    )
    .bind(...args),
  db.prepare(`DELETE FROM own_space WHERE person_id ${ids}`).bind(...args),
];

/** For the batch that gives an account its first name: a space still called My Space takes it. Any other name, or one an
 *  admin has set since, is left: it never follows the person's. */
export const nameOwnSpaceStatements = (
  db: D1Database,
  personId: string,
  now: number,
): D1PreparedStatement[] => [
  db.prepare(BUMP),
  db
    .prepare(
      `UPDATE team SET name = ${NAME}, updatedAt = ?2, rev = ${REV}
       WHERE id = (SELECT space_id FROM own_space WHERE person_id = ?1 AND named = 0)
         AND name = '${UNNAMED_SPACE}' AND ${FIRST_NAME} IS NOT NULL`,
    )
    .bind(personId, now),
  db
    .prepare(
      `UPDATE own_space SET named = 1 WHERE person_id = ?1 AND named = 0 AND ${FIRST_NAME} IS NOT NULL`,
    )
    .bind(personId),
];

/** A space put back under its old name (own-spaces/job.ts) takes its new one again. */
export const renameAgainStatements = (
  db: D1Database,
  personId: string,
  now: number,
): D1PreparedStatement[] => [
  db.prepare(BUMP),
  db
    .prepare(
      `UPDATE team SET name = ${NAME}, updatedAt = ?2, rev = ${REV} WHERE id = 'my_' || ?1 AND madeForPerson = 1
         AND name = (SELECT old_name FROM own_space_job WHERE person_id = ?1)`,
    )
    .bind(personId, now),
  db
    .prepare(
      `UPDATE own_space SET renamed_at = ?2 WHERE person_id = ?1 AND renamed_at IS NULL AND ready_at IS NULL`,
    )
    .bind(personId, now),
];

/** They have seen what their space is called now. */
export async function seeOwnSpaceName(
  db: D1Database,
  personId: string,
  now = Date.now(),
): Promise<void> {
  await db
    .prepare('UPDATE own_space SET name_seen_at = COALESCE(name_seen_at, ?) WHERE person_id = ?')
    .bind(now, personId)
    .run();
}

export type OwnSpaceSwitch = 'signups' | 'guests' | 'job';

/** Whether one of the switches is on (own-space-runbook.md), and since when. */
export async function switchedOn(db: D1Database, name: OwnSpaceSwitch): Promise<number | null> {
  const row = await db
    .prepare('SELECT is_on, changed_at FROM own_space_switch WHERE name = ?')
    .bind(name)
    .first<{ is_on: number; changed_at: number }>();
  return row?.is_on === 1 ? row.changed_at : null;
}

/** A switch as a guard, for a write that already has a batch. */
export const SWITCH_ON = (name: OwnSpaceSwitch) =>
  `EXISTS (SELECT 1 FROM own_space_switch WHERE name = '${name}' AND is_on = 1)`;

/** A new account's space, in one batch, while sign-ups make them. Nothing it had before names another, so the services
 *  move in at once. */
export async function makeSignUpSpace(
  db: D1Database,
  personId: string,
  now = Date.now(),
): Promise<void> {
  await db.batch(
    ownSpaceStatements(db, personId, myWorkId(personId), {
      now,
      readyAt: now,
      guard: { sql: SWITCH_ON('signups'), args: [] },
    }),
  );
}

// Accounts given their space by one cron run, at most.
const MISSED_PER_RUN = 100;

/** Accounts made since sign-ups began to make spaces whose own was not made then (a failure there is logged and never
 *  stops a sign-up): made now. They have had tokens that don't name it, so nothing moves until those have run out. */
export async function makeMissedSpaces(db: D1Database, now = Date.now()): Promise<number> {
  const since = await switchedOn(db, 'signups');
  if (since === null) return 0;
  const { results } = await db
    .prepare(
      `SELECT u.id FROM "user" u WHERE u.createdAt >= ?
         AND NOT EXISTS (SELECT 1 FROM own_space o WHERE o.person_id = u.id)
         AND u.email NOT LIKE '%.invalid' ORDER BY u.createdAt LIMIT ?`,
    )
    .bind(new Date(since).toISOString(), MISSED_PER_RUN)
    .all<{ id: string }>();
  for (const { id } of results) {
    await db.batch(
      ownSpaceStatements(db, id, myWorkId(id), { now, readyAt: now + TOKENS_RUN_OUT_MS }),
    );
  }
  return results.length;
}
