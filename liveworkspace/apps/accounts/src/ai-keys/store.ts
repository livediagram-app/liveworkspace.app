// The `ai_key` rows (liveworkspace/docs/specs/003-accounts/ai-keys.md; migrations/0025_ai_keys.sql): one per space, kept
// as `team` rows whatever the space is, a My Work's under `my_<account id>` with or without a team row. An `account` row
// is a personal key from before 2026-12-31: `moveAccountKeys` moves it, and nothing else reads it. Reads never answer `sealed` to anything but the internal door and the reseal sweep, which
// open it; every other reader takes the row without it (`AiKeyState`).
import type { KeyProviderId } from '@liveworkspace/ai';
import { myWorkId } from '@liveworkspace/api-schema/my-work';
import { IS_OWN } from '../teams/own-space.ts';
import { MAX_TEAMS_PER_ACCOUNT } from '../teams/shared.ts';
import {
  openAiKey,
  sealAiKey,
  AiKeySealError,
  type AiKeyOwner,
  type AiKeySecrets,
} from './seal.ts';

type AiKeyOwnerKind = 'account' | 'team';

export type AiKeyRow = {
  ownerKind: AiKeyOwnerKind;
  ownerId: string;
  provider: KeyProviderId;
  model: string;
  sealed: string;
  keyVersion: number;
  hint: string;
  setBy: string;
  setAt: number;
};

/** A key as Settings may know it: never the key, never the sealed form. */
type AiKeyState = { provider: KeyProviderId; model: string; hint: string; setAt: number };

export const ownerOf = (row: Pick<AiKeyRow, 'ownerKind' | 'ownerId'>): AiKeyOwner =>
  `${row.ownerKind}:${row.ownerId}` as AiKeyOwner;

export const stateOf = (row: AiKeyRow): AiKeyState => ({
  provider: row.provider,
  model: row.model,
  hint: row.hint,
  setAt: row.setAt,
});

// The row's columns as AiKeyRow names them, from the table aliased `k`.
const COLUMNS = `k.owner_kind AS ownerKind, k.owner_id AS ownerId, k.provider AS provider, k.model AS model,
  k.sealed AS sealed, k.key_version AS keyVersion, k.hint AS hint, k.set_by AS setBy, k.set_at AS setAt`;

/** A space's key row, a My Work's included. */
export function readSpaceKey(db: D1Database, spaceId: string): Promise<AiKeyRow | null> {
  return db
    .prepare(`SELECT ${COLUMNS} FROM ai_key k WHERE k.owner_kind = 'team' AND k.owner_id = ?`)
    .bind(spaceId)
    .first<AiKeyRow>();
}

/** Whether the space `space` is the My Work of `person` from before it was an ordinary space, as SQL: theirs with no row
 *  saying so. Each is named once. */
const UNCONVERTED = (space: string, person: string) =>
  `(${space} = 'my_' || ${person} AND NOT EXISTS (SELECT 1 FROM own_space WHERE person_id = ${person}))`;

type SpaceAiKey = {
  id: string;
  name: string;
  /** Its admin, or its organisation's: they may manage the key. */
  canManage: boolean;
  key: AiKeyRow | null;
};

/** Each space the person has joined but their own My Work (at most MAX_TEAMS_PER_ACCOUNT), someone else's shared My Work
 *  included, with its key row if it has one: one query. */
export async function readSpaceKeys(db: D1Database, userId: string): Promise<SpaceAiKey[]> {
  const { results } = await db
    .prepare(
      `SELECT t.id AS spaceId, t.name AS spaceName,
              (m.role = 'admin' OR EXISTS (SELECT 1 FROM organisation_admin a
                WHERE a.organisationId = t.organisationId AND a.userId = m.userId)) AS canManage, ${COLUMNS}
       FROM team_member m JOIN team t ON t.id = m.teamId
       LEFT JOIN ai_key k ON k.owner_kind = 'team' AND k.owner_id = t.id
       WHERE m.userId = ?1 AND m.status = 'joined' AND t.deletedAt IS NULL AND NOT ${IS_OWN('t', 'm.userId')}
       ORDER BY t.name COLLATE NOCASE, t.id LIMIT ?2`,
    )
    .bind(userId, MAX_TEAMS_PER_ACCOUNT)
    .all<AiKeyRow & { spaceId: string; spaceName: string; canManage: number }>();
  return (results ?? []).map(({ spaceId, spaceName, canManage, ...key }) => ({
    id: spaceId,
    name: spaceName,
    canManage: canManage === 1,
    key: key.ownerKind ? (key as AiKeyRow) : null,
  }));
}

/** The key that may answer for `userId` in `spaceId`'s work now: the space's, if they are a joined member of that
 *  undeleted space, or it is their own My Work. One query; membership is read here, never from a token's claim. */
export function readApplyingKey(
  db: D1Database,
  userId: string,
  spaceId: string,
): Promise<AiKeyRow | null> {
  return db
    .prepare(
      `SELECT ${COLUMNS} FROM ai_key k
       WHERE k.owner_kind = 'team' AND k.owner_id = ?1 AND (${UNCONVERTED('?1', '?2')} OR EXISTS (
         SELECT 1 FROM team t JOIN team_member m ON m.teamId = t.id
         WHERE t.id = ?1 AND t.deletedAt IS NULL AND m.userId = ?2 AND m.status = 'joined'))`,
    )
    .bind(spaceId, userId)
    .first<AiKeyRow>();
}

/** Whether the space may still hold a key as it is written, for the same statement: it is open and `setBy` still runs it,
 *  or it is `setBy`'s own My Work and their account is open. Checking a key with its provider takes seconds, and the space
 *  may be deleted, or the person removed or their account closed, meanwhile; no later delete would find a key saved after
 *  that. */
function mayHoldKey({ ownerId, setBy }: Pick<AiKeyRow, 'ownerId' | 'setBy'>) {
  return {
    sql: `(${UNCONVERTED('?', '?')} AND EXISTS (SELECT 1 FROM user WHERE id = ?)) OR EXISTS (SELECT 1 FROM team t WHERE t.id = ? AND t.deletedAt IS NULL AND (
      EXISTS (SELECT 1 FROM team_member m
        WHERE m.teamId = t.id AND m.userId = ? AND m.status = 'joined' AND m.role = 'admin')
      OR EXISTS (SELECT 1 FROM organisation_admin a WHERE a.organisationId = t.organisationId AND a.userId = ?)))`,
    args: [ownerId, setBy, setBy, setBy, ownerId, setBy, setBy],
  };
}

/** Holds once `row` is the owner's key: the guard for what is written beside it. */
export const aiKeySaved = (row: AiKeyRow) => ({
  sql: 'EXISTS (SELECT 1 FROM ai_key WHERE owner_kind = ? AND owner_id = ? AND sealed = ?)',
  args: [row.ownerKind, row.ownerId, row.sealed],
});

/** The statement that saves a key, replacing whatever the owner had. Changes nothing for an owner that may no longer
 *  hold one (`mayHoldKey`). */
export function saveAiKeyStatement(db: D1Database, row: AiKeyRow): D1PreparedStatement {
  const held = mayHoldKey(row);
  return db
    .prepare(
      `INSERT INTO ai_key (owner_kind, owner_id, provider, model, sealed, key_version, hint, set_by, set_at)
       SELECT ?, ?, ?, ?, ?, ?, ?, ?, ? WHERE (${held.sql})
       ON CONFLICT (owner_kind, owner_id) DO UPDATE SET provider = excluded.provider, model = excluded.model,
         sealed = excluded.sealed, key_version = excluded.key_version, hint = excluded.hint,
         set_by = excluded.set_by, set_at = excluded.set_at`,
    )
    .bind(
      row.ownerKind,
      row.ownerId,
      row.provider,
      row.model,
      row.sealed,
      row.keyVersion,
      row.hint,
      row.setBy,
      row.setAt,
      ...held.args,
    );
}

export const setAiModelStatement = (
  db: D1Database,
  spaceId: string,
  model: string,
): D1PreparedStatement =>
  db
    .prepare(`UPDATE ai_key SET model = ? WHERE owner_kind = 'team' AND owner_id = ?`)
    .bind(model, spaceId);

export const deleteSpaceKeyStatement = (db: D1Database, spaceId: string): D1PreparedStatement =>
  db.prepare(`DELETE FROM ai_key WHERE owner_kind = 'team' AND owner_id = ?`).bind(spaceId);

/** A team's key goes in the batch that deletes the team (teams/manage.ts deleteTeamRows), once it is deleted. */
export const deleteTeamAiKeyStatement = (db: D1Database, teamId: string): D1PreparedStatement =>
  db
    .prepare(
      `DELETE FROM ai_key WHERE owner_kind = 'team' AND owner_id = ?1
         AND EXISTS (SELECT 1 FROM team WHERE id = ?1 AND deletedAt IS NOT NULL)`,
    )
    .bind(teamId);

/** The same for every space `closed` (SQL and its binds) answers. */
export const closeTeamsAiKeysStatement = (
  db: D1Database,
  closed: string,
  args: unknown[],
): D1PreparedStatement =>
  db
    .prepare(`DELETE FROM ai_key WHERE owner_kind = 'team' AND owner_id IN (${closed})`)
    .bind(...args);

/** An account's My Work's key, whoever added it (unless others go on in it as an ordinary space), and any personal key not yet moved there, when the account closes
 *  (delete-account.ts). */
export async function deleteAccountAiKey(db: D1Database, userId: string): Promise<void> {
  await db.batch([
    db
      .prepare(
        `DELETE FROM ai_key WHERE owner_kind = 'team' AND owner_id = ?1
           AND NOT EXISTS (SELECT 1 FROM team WHERE id = ?1 AND madeForPerson = 1 AND deletedAt IS NULL)`,
      )
      .bind(myWorkId(userId)),
    db.prepare(`DELETE FROM ai_key WHERE owner_kind = 'account' AND owner_id = ?`).bind(userId),
  ]);
}

/** Personal keys looked at a cron run, at most. */
const MOVE_BATCH = 50;

export type MoveResult = { moved: number; dropped: number; unreadable: number };

/** Each personal key left from before 2026-12-31 becomes its owner's My Work's (ai-keys.md "Moving a personal key"): opened
 *  and sealed again under the My Work's name, the new row saved and the old one removed in one batch, both only while the
 *  old row is the one that was read. A My Work with a key keeps it, and the old row goes. One that won't open is counted
 *  and left, unused. Safe to run again, and by two crons at once. */
export async function moveAccountKeys(
  db: D1Database,
  secrets: AiKeySecrets,
  batch = MOVE_BATCH,
): Promise<MoveResult> {
  const dropped = await db
    .prepare(
      `DELETE FROM ai_key WHERE owner_kind = 'account' AND EXISTS (
         SELECT 1 FROM ai_key n WHERE n.owner_kind = 'team' AND n.owner_id = ? || ai_key.owner_id)`,
    )
    .bind(myWorkId(''))
    .run();
  const result: MoveResult = { moved: 0, dropped: dropped.meta.changes, unreadable: 0 };
  // In no order, so rows that won't open never stand in front of ones that will.
  const { results } = await db
    .prepare(
      `SELECT ${COLUMNS} FROM ai_key k WHERE k.owner_kind = 'account' ORDER BY RANDOM() LIMIT ?`,
    )
    .bind(batch)
    .all<AiKeyRow>();
  for (const row of results ?? []) {
    let apiKey: string;
    try {
      apiKey = await openAiKey(secrets, ownerOf(row), row.provider, row.sealed);
    } catch (error) {
      if (!(error instanceof AiKeySealError)) throw error;
      result.unreadable++;
      continue;
    }
    const ownerId = myWorkId(row.ownerId);
    const next = await sealAiKey(secrets, `team:${ownerId}`, row.provider, apiKey);
    const unchanged = `owner_kind = 'account' AND owner_id = ? AND sealed = ? AND model = ?`;
    const was = [row.ownerId, row.sealed, row.model];
    const [saved] = await db.batch([
      db
        .prepare(
          `INSERT INTO ai_key (owner_kind, owner_id, provider, model, sealed, key_version, hint, set_by, set_at)
           SELECT 'team', ?, ?, ?, ?, ?, ?, ?, ? WHERE EXISTS (SELECT 1 FROM ai_key WHERE ${unchanged})
             AND EXISTS (SELECT 1 FROM user WHERE id = ?)
           ON CONFLICT (owner_kind, owner_id) DO NOTHING`,
        )
        .bind(
          ownerId,
          row.provider,
          row.model,
          next.sealed,
          next.version,
          row.hint,
          row.setBy,
          row.setAt,
          ...was,
          row.ownerId,
        ),
      // Only once their My Work holds a key: this one, or one saved meanwhile.
      db
        .prepare(
          `DELETE FROM ai_key WHERE ${unchanged}
             AND EXISTS (SELECT 1 FROM ai_key n WHERE n.owner_kind = 'team' AND n.owner_id = ?)`,
        )
        .bind(...was, ownerId),
    ]);
    if (saved?.meta.changes) result.moved++;
  }
  return result;
}

/** Rows re-sealed a cron run, at most. */
const RESEAL_BATCH = 50;

type ResealResult = { resealed: number; unreadable: number; left: number };

/** A rotation's second half (ai-keys.md "Rotating the master secret"): rows sealed under the previous version, opened
 *  and sealed again under the current secret, `RESEAL_BATCH` a run, oldest first. A row replaced meanwhile is left
 *  as it is; one that opens under neither secret is counted and left. Runs only while a previous secret is set. */
export async function resealAiKeys(
  db: D1Database,
  secrets: AiKeySecrets,
  batch = RESEAL_BATCH,
): Promise<ResealResult> {
  const result: ResealResult = { resealed: 0, unreadable: 0, left: 0 };
  if (!secrets.previous) return result;
  const version = secrets.current.version;
  // Only the previous secret's rows: a row under any other version opens under neither secret, and taking those
  // first would stall the sweep behind them run after run.
  const { results } = await db
    .prepare(`SELECT ${COLUMNS} FROM ai_key k WHERE k.key_version = ? ORDER BY k.set_at LIMIT ?`)
    .bind(secrets.previous.version, batch)
    .all<AiKeyRow>();
  for (const row of results ?? []) {
    let apiKey: string;
    try {
      apiKey = await openAiKey(secrets, ownerOf(row), row.provider, row.sealed);
    } catch (error) {
      if (!(error instanceof AiKeySealError)) throw error;
      result.unreadable++;
      continue;
    }
    const next = await sealAiKey(secrets, ownerOf(row), row.provider, apiKey);
    const written = await db
      .prepare(
        `UPDATE ai_key SET sealed = ?, key_version = ? WHERE owner_kind = ? AND owner_id = ? AND sealed = ?`,
      )
      .bind(next.sealed, next.version, row.ownerKind, row.ownerId, row.sealed)
      .run();
    if (written.meta.changes > 0) result.resealed++;
  }
  const left = await db
    .prepare('SELECT COUNT(*) AS n FROM ai_key WHERE key_version != ?')
    .bind(version)
    .first<{ n: number }>();
  result.left = left?.n ?? 0;
  return result;
}
