// The `ai_key` rows (liveworkspace/docs/specs/003-accounts/ai-keys.md; migrations/0025_ai_keys.sql): one per owner, a
// person's or a team's. Reads never answer `sealed` to anything but the internal door and the reseal sweep, which
// open it; every other reader takes the row without it (`AiKeyState`).
import type { KeyProviderId } from '@liveworkspace/ai';
import { NOT_MY_WORK } from '../teams/my-work.ts';
import { MAX_TEAMS_PER_ACCOUNT } from '../teams/shared.ts';
import {
  openAiKey,
  sealAiKey,
  AiKeySealError,
  type AiKeyOwner,
  type AiKeySecrets,
} from './seal.ts';

export type AiKeyOwnerKind = 'account' | 'team';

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

export function readAiKey(
  db: D1Database,
  kind: AiKeyOwnerKind,
  id: string,
): Promise<AiKeyRow | null> {
  return db
    .prepare(`SELECT ${COLUMNS} FROM ai_key k WHERE k.owner_kind = ? AND k.owner_id = ?`)
    .bind(kind, id)
    .first<AiKeyRow>();
}

/** A member's choice in a team's work (ai-keys.md "Your choice in a team's work"): no row is `'own'`. */
export type AiTeamUse = 'own' | 'built-in';

export const isAiTeamUse = (value: unknown): value is AiTeamUse =>
  value === 'own' || value === 'built-in';

type TeamAiKey = {
  id: string;
  name: string;
  role: 'admin' | 'member';
  key: AiKeyRow | null;
  use: AiTeamUse;
};

/** Each team the person has joined (at most MAX_TEAMS_PER_ACCOUNT), with its key row if it has one: one query. */
export async function readTeamAiKeys(db: D1Database, userId: string): Promise<TeamAiKey[]> {
  const { results } = await db
    .prepare(
      `SELECT t.id AS teamId, t.name AS teamName, m.role AS role, u.source AS teamUse, ${COLUMNS}
       FROM team_member m JOIN team t ON t.id = m.teamId
       LEFT JOIN ai_key k ON k.owner_kind = 'team' AND k.owner_id = t.id
       LEFT JOIN ai_team_use u ON u.user_id = m.userId AND u.team_id = t.id
       WHERE m.userId = ? AND m.status = 'joined' AND t.deletedAt IS NULL AND ${NOT_MY_WORK('t')}
       ORDER BY t.name COLLATE NOCASE, t.id LIMIT ?`,
    )
    .bind(userId, MAX_TEAMS_PER_ACCOUNT)
    .all<
      AiKeyRow & {
        teamId: string;
        teamName: string;
        role: 'admin' | 'member';
        teamUse: AiTeamUse | null;
      }
    >();
  return (results ?? []).map(({ teamId, teamName, role, teamUse, ...key }) => ({
    id: teamId,
    name: teamName,
    role,
    key: key.ownerKind ? (key as AiKeyRow) : null,
    use: teamUse === 'built-in' ? 'built-in' : 'own',
  }));
}

/** The keys that may answer for `userId` now: their own, and the team's if they are a joined member of that
 *  undeleted team. One query; membership is read here, never from a token's claim. */
export async function readApplyingKeys(
  db: D1Database,
  userId: string,
  teamId: string | null,
): Promise<{ team: AiKeyRow | null; account: AiKeyRow | null }> {
  const { results } = await db
    .prepare(
      `SELECT ${COLUMNS} FROM ai_key k WHERE k.owner_kind = 'account' AND k.owner_id = ?1
       UNION ALL
       SELECT ${COLUMNS}
         FROM ai_key k JOIN team t ON t.id = k.owner_id
         JOIN team_member m ON m.teamId = t.id AND m.userId = ?1 AND m.status = 'joined'
       WHERE k.owner_kind = 'team' AND k.owner_id = ?2 AND t.deletedAt IS NULL`,
    )
    .bind(userId, teamId ?? '')
    .all<AiKeyRow>();
  const rows = results ?? [];
  return {
    team: rows.find((r) => r.ownerKind === 'team') ?? null,
    account: rows.find((r) => r.ownerKind === 'account') ?? null,
  };
}

/** The person's choice in `teamId`'s work, `'own'` with none saved. Read by the key door only where it decides
 *  something: a team with no key of its own, and a key of the person's own to skip. One primary-key read. */
export async function readAiTeamUse(
  db: D1Database,
  userId: string,
  teamId: string,
): Promise<AiTeamUse> {
  const row = await db
    .prepare('SELECT source FROM ai_team_use WHERE user_id = ? AND team_id = ?')
    .bind(userId, teamId)
    .first<{ source: AiTeamUse }>();
  return row?.source === 'built-in' ? 'built-in' : 'own';
}

/** Saves the person's choice in `teamId`'s work, only while they are a joined member of that undeleted team: a write
 *  for any other team changes nothing (`meta.changes` 0). */
export const setAiTeamUseStatement = (
  db: D1Database,
  userId: string,
  teamId: string,
  use: AiTeamUse,
  now: number,
): D1PreparedStatement =>
  db
    .prepare(
      `INSERT INTO ai_team_use (user_id, team_id, source, set_at)
       SELECT ?1, ?2, ?3, ?4 WHERE EXISTS (
         SELECT 1 FROM team_member m JOIN team t ON t.id = m.teamId
         WHERE m.userId = ?1 AND m.teamId = ?2 AND m.status = 'joined' AND t.deletedAt IS NULL)
       ON CONFLICT (user_id, team_id) DO UPDATE SET source = excluded.source, set_at = excluded.set_at`,
    )
    .bind(userId, teamId, use, now);

/** Every member's choice in a team's work goes in the batch that deletes the team, once it is deleted. */
export const deleteTeamAiUseStatement = (db: D1Database, teamId: string): D1PreparedStatement =>
  db
    .prepare(
      `DELETE FROM ai_team_use WHERE team_id = ?1
         AND EXISTS (SELECT 1 FROM team WHERE id = ?1 AND deletedAt IS NOT NULL)`,
    )
    .bind(teamId);

/** Whether the key's owner may still hold it as it is written, for the same statement: the account is open, or the team
 *  is and `setBy` still runs it. Checking a key with its provider takes seconds, and the team may be deleted, or the
 *  person removed or their account closed, meanwhile; no later delete would find a key saved after that. */
function mayHoldKey(row: Pick<AiKeyRow, 'ownerKind' | 'ownerId' | 'setBy'>) {
  if (row.ownerKind === 'account')
    return { sql: 'EXISTS (SELECT 1 FROM user WHERE id = ?)', args: [row.ownerId] };
  return {
    sql: `EXISTS (SELECT 1 FROM team t WHERE t.id = ? AND t.deletedAt IS NULL AND (
      EXISTS (SELECT 1 FROM team_member m
        WHERE m.teamId = t.id AND m.userId = ? AND m.status = 'joined' AND m.role = 'admin')
      OR EXISTS (SELECT 1 FROM organisation_admin a WHERE a.organisationId = t.organisationId AND a.userId = ?)))`,
    args: [row.ownerId, row.setBy, row.setBy],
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
       SELECT ?, ?, ?, ?, ?, ?, ?, ?, ? WHERE ${held.sql}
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
  kind: AiKeyOwnerKind,
  id: string,
  model: string,
): D1PreparedStatement =>
  db
    .prepare('UPDATE ai_key SET model = ? WHERE owner_kind = ? AND owner_id = ?')
    .bind(model, kind, id);

export const deleteAiKeyStatement = (
  db: D1Database,
  kind: AiKeyOwnerKind,
  id: string,
): D1PreparedStatement =>
  db.prepare('DELETE FROM ai_key WHERE owner_kind = ? AND owner_id = ?').bind(kind, id);

/** A team's key goes in the batch that deletes the team (teams/manage.ts deleteTeamRows), once it is deleted. */
export const deleteTeamAiKeyStatement = (db: D1Database, teamId: string): D1PreparedStatement =>
  db
    .prepare(
      `DELETE FROM ai_key WHERE owner_kind = 'team' AND owner_id = ?1
         AND EXISTS (SELECT 1 FROM team WHERE id = ?1 AND deletedAt IS NOT NULL)`,
    )
    .bind(teamId);

/** An account's own key, and its choices in every team's work, when the account closes (delete-account.ts). */
export async function deleteAccountAiKey(db: D1Database, userId: string): Promise<void> {
  await db.batch([
    deleteAiKeyStatement(db, 'account', userId),
    db.prepare('DELETE FROM ai_team_use WHERE user_id = ?').bind(userId),
  ]);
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
