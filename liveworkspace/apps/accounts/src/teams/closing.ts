// An account leaving every space as it closes (liveworkspace/docs/specs/003-accounts/ending-a-space.md "Closing an
// account"). Each statement reads who is in a space as it runs, never before, so two people closing at once, or somebody
// joining meanwhile, can't leave a space with nobody in it or nobody to run it.

import { myWorkId } from '@liveworkspace/api-schema/my-work';
import { ANONYMISED_PERSON } from '@liveworkspace/index-client';
import { closeTeamsAiKeysStatement } from '../ai-keys/store.ts';
import { closeTeamsBrandKitsStatement } from '../brand-kit.ts';
import { closeTeamsLogosStatement } from '../space-logos.ts';
import { closeAccountOrganisationStatements } from '../organisations/writes.ts';
import { closeTeamsOrganisationsIfEmptyStatements } from '../organisations/shared.ts';
import { OTHERS_IN_MY_WORK } from '../own-spaces/settle.ts';
import { leavingEveryTeamStatements } from './leaving.ts';
import { readOwnSpace } from './own-space.ts';
import { BUMP, DELETED_MEMBER_EMAIL, REV } from './shared.ts';

/** Whether a close was refused, nothing changed, because someone is in its own space whose files a service still holds as
 *  the account's: they are made the space's first (own-spaces/settle.ts). */
export const isOwnSpaceUnsettled = (error: unknown): boolean =>
  /NOT NULL constraint failed: own_space\.person_id/.test(String(error));

// The open spaces the account `?1` is in, before its rows go.
const ITS_SPACES = `SELECT m.teamId FROM team_member m WHERE m.userId = ?1 AND m.status = 'joined'`;
// Those of them that close in this batch, at `?2`: nobody else was in them.
const CLOSED_NOW = `SELECT t.id FROM team t WHERE t.deletedAt = ?2 AND t.id IN (${ITS_SPACES})`;

/**
 * Before an account is deleted: it leaves every space. One it is alone in goes with it; in any other where it is the only
 * admin the longest-standing member becomes one. Then its address comes off every row it had (those it joined, was removed
 * from or left, and invitations to it it turned down), each moved on in the change feed so the apps' copies lose it too. An
 * invitation still waiting for its address is withdrawn in the same update, so the hourly sweep sends no more reminders to
 * an address whose account closed (Work Tracker 1947). Every row it invited names ANONYMISED_PERSON as its inviter
 * (invitedBy has no foreign key; the change feed doesn't carry it). Answers the spaces that closed with it. Throws
 * `isOwnSpaceUnsettled`, nothing changed, when that has to come first.
 *
 * `alongside`: statements for the end of the same batch, given every space that may close (the account deletion's purge
 * record), so what closed is written down with the closing itself. One that stayed open is among them, so a statement
 * checks it is deleted.
 */
export async function leaveAllTeams(
  db: D1Database,
  userId: string,
  now = Date.now(),
  alongside: (closing: string[]) => D1PreparedStatement[] = () => [],
): Promise<string[]> {
  const [{ results: spaces }, own, user] = await Promise.all([
    db.prepare(ITS_SPACES).bind(userId).all<{ teamId: string }>(),
    readOwnSpace(db, userId),
    db.prepare('SELECT email FROM "user" WHERE id = ?').bind(userId).first<{ email: string }>(),
  ]);
  const ids = spaces.map((row) => row.teamId);
  const closed = (statement: string) => db.prepare(statement).bind(userId, now);
  await db.batch([
    // Somebody in its own space whose files a service may still hold as the account's: the whole batch fails (a row with no
    // person), and the caller has them made the space's first (delete-account.ts).
    db
      .prepare(
        `INSERT INTO own_space (person_id, space_id, made_at) SELECT NULL, 'my_' || ?1, 0
         WHERE ${OTHERS_IN_MY_WORK('?1')}
           AND NOT EXISTS (SELECT 1 FROM own_space WHERE person_id = ?1 AND told_at IS NOT NULL)
           AND NOT EXISTS (SELECT 1 FROM own_space WHERE person_id = ?1 AND space_id <> 'my_' || ?1)`,
      )
      .bind(userId),
    // Every space's AI key the account set, and its choice in every space's work, go with it (leaving.ts).
    ...leavingEveryTeamStatements(db, userId),
    // An organisation it was the only admin of passes to someone in it first (organisations.md).
    ...closeAccountOrganisationStatements(db, userId, now),
    db.prepare(BUMP),
    closed(
      `UPDATE team SET deletedAt = ?2, updatedAt = ?2, rev = ${REV},
         inviteLinkNonce = NULL, inviteLinkHash = NULL, inviteLinkExpiresAt = NULL
       WHERE deletedAt IS NULL AND id IN (${ITS_SPACES}) AND NOT EXISTS (SELECT 1 FROM team_member o
         WHERE o.teamId = team.id AND o.status = 'joined' AND o.userId IS NOT ?1)`,
    ),
    // What each of those held goes with it, as when one is deleted (manage.ts deleteTeamRows).
    closeTeamsAiKeysStatement(db, CLOSED_NOW, [userId, now]),
    closeTeamsBrandKitsStatement(db, CLOSED_NOW, [userId, now]),
    closeTeamsLogosStatement(db, CLOSED_NOW, [userId, now]),
    ...closeTeamsOrganisationsIfEmptyStatements(db, CLOSED_NOW, [userId, now]),
    db.prepare(BUMP),
    closed(
      `UPDATE team_member SET role = 'admin', updatedAt = ?2, rev = ${REV} WHERE id IN (
         SELECT (SELECT o.id FROM team_member o WHERE o.teamId = t.id AND o.status = 'joined' AND o.userId IS NOT ?1
             ORDER BY o.createdAt, o.id LIMIT 1)
           FROM team t WHERE t.deletedAt IS NULL AND t.id IN (${ITS_SPACES})
             AND NOT EXISTS (SELECT 1 FROM team_member a WHERE a.teamId = t.id AND a.status = 'joined'
               AND a.role = 'admin' AND a.userId IS NOT ?1))`,
    ),
    // Invitations to a space that closed go with it. None of its rows keeps `admin`: nobody deleted it
    // (deleted-team-work.ts).
    db.prepare(BUMP),
    closed(
      `UPDATE team_member SET role = 'member', updatedAt = ?2, rev = ${REV},
         status = CASE WHEN status = 'invited' THEN 'removed' ELSE status END
       WHERE status IN ('invited', 'joined') AND teamId IN (${CLOSED_NOW})`,
    ),
    // Its own rows last: they are how every statement above finds its spaces.
    db.prepare(BUMP),
    closed(
      `UPDATE team_member SET status = 'removed', updatedAt = ?2, rev = ${REV} WHERE userId = ?1 AND status = 'joined'`,
    ),
    db.prepare(BUMP),
    db
      .prepare(
        // Another account's row it left has the day it left (account-api/payers.ts), which this doesn't move.
        `UPDATE team_member SET email = ?1, rev = ${REV},
           updatedAt = CASE WHEN status = 'removed' AND userId IS NOT NULL AND userId != ?3 THEN updatedAt ELSE ?2 END,
           status = CASE WHEN status = 'invited' THEN 'removed' ELSE status END
         WHERE (userId = ?3 OR (email = ?4 AND status IN ('invited', 'declined', 'removed')))
           AND email != ?1`,
      )
      .bind(DELETED_MEMBER_EMAIL, now, userId, user?.email.toLowerCase() ?? ''),
    db
      .prepare('UPDATE team_member SET invitedBy = ? WHERE invitedBy = ?')
      .bind(ANONYMISED_PERSON, userId),
    // Which space was their own, and where their files went, is nothing once they have gone.
    ...['own_space', 'own_space_job', 'default_space'].map((table) =>
      db.prepare(`DELETE FROM ${table} WHERE person_id = ?`).bind(userId),
    ),
    // The spaces made for it are named among those that close even when it was out of them, as they may have closed before:
    // the index then forgets whose they were. One still open is never recorded as closing (index-purge.ts).
    ...alongside([...new Set([...ids, ...(own ? [myWorkId(userId), own.space_id] : [])])]),
  ]);
  const { results } = await db
    .prepare(
      `SELECT id FROM team WHERE deletedAt = ? AND id IN (SELECT value FROM json_each(?)) ORDER BY id`,
    )
    .bind(now, JSON.stringify(ids))
    .all<{ id: string }>();
  return results.map((row) => row.id);
}
