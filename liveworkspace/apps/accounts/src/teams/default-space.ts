// A person's default space: where a new file goes when nothing says where (liveworkspace/docs/specs/003-accounts/
// ending-a-space.md "The default space"). The index asks here as each such file is made, so what it is told is never older
// than a removal.

import { myWorkId } from '@liveworkspace/api-schema/my-work';
import { IS_IN } from './own-space.ts';
import { fail, ok, type Result } from './shared.ts';

export type DefaultSpace = {
  /** Null: their own, or the My Work it was before it was a space. */
  id: string | null;
  /** They are out of the one they had, so they are asked for another when they next make something. Until then, this. */
  ask: boolean;
};

type Row = {
  own: string | null;
  ownIn: number;
  chosen: string | null;
  chosenIn: number;
  longest: string | null;
};

// The space made for someone as they signed up is as old as their account; any other, as their place in it.
const LONGEST = `(SELECT lm.teamId FROM team_member lm JOIN team lt ON lt.id = lm.teamId
  WHERE lm.userId = ?1 AND lm.status = 'joined' AND lt.deletedAt IS NULL
  ORDER BY CASE WHEN lm.teamId = 'my_' || ?1 THEN 0 ELSE lm.createdAt END, lm.id LIMIT 1)`;

/** The default space of `personId` now, and their own, by its id: null while they have none. */
export async function readDefaultSpace(
  db: D1Database,
  personId: string,
): Promise<DefaultSpace & { own: string | null }> {
  const row = (await db
    .prepare(
      `SELECT (SELECT space_id FROM own_space WHERE person_id = ?1) AS own,
         ${IS_IN('?1', '(SELECT space_id FROM own_space WHERE person_id = ?1)')} AS ownIn,
         (SELECT space_id FROM default_space WHERE person_id = ?1) AS chosen,
         ${IS_IN('?1', '(SELECT space_id FROM default_space WHERE person_id = ?1)')} AS chosenIn,
         ${LONGEST} AS longest`,
    )
    .bind(personId)
    .first<Row>())!;
  // A My Work not converted yet has no row, and is always there.
  const hasOwn = row.own === null || row.ownIn === 1;
  const own = hasOwn ? (row.own ?? myWorkId(personId)) : null;
  const named = (id: string) => (id === own ? null : id);
  if (row.chosen === null && hasOwn) return { id: null, ask: false, own };
  if (row.chosen !== null && row.chosenIn === 1) return { id: named(row.chosen), ask: false, own };
  // Nothing they are in: what is reserved as their own, which nobody else reaches.
  const longest = row.own === null ? null : (row.longest ?? null);
  return { id: longest === null ? null : named(longest), ask: true, own };
}

/** Whether a page's word for a space means the person's own. */
const meansOwn = (value: unknown): boolean => value === null || value === 'personal';

/** For the batch that takes their default space from them, or for one alone: `spaceId` is their default from now on, while
 *  they are in it. `personal`, their own, is no row. */
export function defaultSpaceStatements(
  db: D1Database,
  personId: string,
  spaceId: string,
  now: number,
  guard: { sql: string; args: unknown[] } = { sql: '1', args: [] },
): D1PreparedStatement[] {
  if (spaceId === 'personal')
    return [
      db
        .prepare(`DELETE FROM default_space WHERE person_id = ? AND ${guard.sql}`)
        .bind(personId, ...guard.args),
    ];
  return [
    db
      .prepare(
        `INSERT INTO default_space (person_id, space_id, chosen_at) SELECT ?1, ?2, ?3
         WHERE ${IS_IN('?1', '?2')} AND ${guard.sql}
         ON CONFLICT (person_id) DO UPDATE SET space_id = excluded.space_id, chosen_at = excluded.chosen_at`,
      )
      .bind(personId, spaceId, now, ...guard.args),
  ];
}

/** Settings' Default Space, and the question asked of someone out of theirs. */
export async function setDefaultSpace(
  db: D1Database,
  personId: string,
  spaceId: unknown,
  now = Date.now(),
): Promise<Result<DefaultSpace>> {
  const own = await db
    .prepare(
      `SELECT space_id AS id, ${IS_IN('?1', 'own_space.space_id')} AS isIn FROM own_space WHERE person_id = ?1`,
    )
    .bind(personId)
    .first<{ id: string; isIn: number }>();
  const mine = own?.id ?? myWorkId(personId);
  if (meansOwn(spaceId) || spaceId === mine) {
    if (own && own.isIn !== 1) return fail(409, 'no_own_space');
    await db.prepare('DELETE FROM default_space WHERE person_id = ?').bind(personId).run();
    return ok({ id: null, ask: false });
  }
  if (typeof spaceId !== 'string') return fail(400, 'space_invalid');
  const [set] = await db.batch(defaultSpaceStatements(db, personId, spaceId, now));
  return set?.meta.changes ? ok({ id: spaceId, ask: false }) : fail(404, 'not_found');
}
