// A person's GitHub sign-in, in their own store (docs/specs/027-repositories/github-diagrams.md "The App"): their
// login, their token and its refresh token sealed for them alone, the trips to GitHub they started, and which
// installations they connected. The tokens leave only as the answer to `githubToken`, for the one call that needs
// it, and nothing here logs one.
import { importSealKey, seal, unseal } from '@liveworkspace/api-kit/sealed';
import { CONNECT_STATE_TTL_MS } from '@liveworkspace/github-app';
import type { ItemSql } from '@liveworkspace/index-app';
import { GITHUB_STATES_MAX, type GithubKeepConfig } from '../github/github-config';
import { refreshPersonToken, revokePersonToken, type PersonTokens } from '../github/github-oauth';

/** The tokens' use before they lapse, so one never lapses under the call it was handed to. */
const RENEW_BEFORE_MS = 5 * 60 * 1000;

export type GithubStateKind = 'connect' | 'sign-in';
export type GithubState = { kind: GithubStateKind; returnTo: string };

/** `none`: not signed in to GitHub, or GitHub has refused the sign-in. `down`: GitHub didn't say. */
export type GithubTokenAnswer =
  { status: 'ok'; token: string; login: string } | { status: 'none' } | { status: 'down' };

type Row = {
  login: string;
  token: string;
  expires_at: number | null;
  refresh_token: string | null;
  refresh_expires_at: number | null;
};

const sealContext = (personId: string, what: 'token' | 'refresh') =>
  `livediagram:github:${what}:${personId}`;

export function readLogin(sql: ItemSql): string | null {
  const row = sql.exec('SELECT login FROM github_identity').toArray()[0];
  return typeof row?.login === 'string' ? row.login : null;
}

export async function saveIdentity(
  sql: ItemSql,
  config: GithubKeepConfig,
  personId: string,
  login: string,
  tokens: PersonTokens,
): Promise<void> {
  const key = (await importSealKey(config.tokenKey))!;
  const token = await seal(key, sealContext(personId, 'token'), tokens.token);
  const refresh = tokens.refreshToken
    ? await seal(key, sealContext(personId, 'refresh'), tokens.refreshToken)
    : null;
  sql.exec(
    `INSERT INTO github_identity (id, login, token, expires_at, refresh_token, refresh_expires_at)
     VALUES (1, ?, ?, ?, ?, ?)
     ON CONFLICT (id) DO UPDATE SET login = excluded.login, token = excluded.token,
       expires_at = excluded.expires_at, refresh_token = excluded.refresh_token,
       refresh_expires_at = excluded.refresh_expires_at`,
    login,
    token,
    tokens.expiresAt,
    refresh,
    tokens.refreshExpiresAt,
  );
}

export const dropIdentity = (sql: ItemSql): void => {
  sql.exec('DELETE FROM github_identity');
};

/** The person's token, renewed when it is about to lapse. The caller runs one at a time: a refresh token works once. */
export async function tokenFor(
  sql: ItemSql,
  config: GithubKeepConfig,
  personId: string,
  now: number,
): Promise<GithubTokenAnswer> {
  const row = sql.exec('SELECT * FROM github_identity').toArray()[0] as Row | undefined;
  if (!row) return { status: 'none' };
  const key = (await importSealKey(config.tokenKey))!;
  const { login } = row;
  if (row.expires_at === null || row.expires_at - RENEW_BEFORE_MS > now) {
    const token = await unseal(key, sealContext(personId, 'token'), row.token);
    // Sealed with a key since replaced: signing in again is the way back.
    if (token === null) dropIdentity(sql);
    return token === null ? { status: 'none' } : { status: 'ok', token, login };
  }
  const refresh =
    row.refresh_token !== null && (row.refresh_expires_at ?? Infinity) > now
      ? await unseal(key, sealContext(personId, 'refresh'), row.refresh_token)
      : null;
  if (refresh === null) {
    dropIdentity(sql);
    return { status: 'none' };
  }
  const renewed = await refreshPersonToken(config.app, refresh, now);
  if (renewed === 'down') return { status: 'down' };
  if (renewed === 'refused') {
    dropIdentity(sql);
    return { status: 'none' };
  }
  await saveIdentity(sql, config, personId, login, renewed);
  return { status: 'ok', token: renewed.token, login };
}

/** The sign-in ended here and at GitHub. */
export async function forgetIdentity(
  sql: ItemSql,
  config: GithubKeepConfig,
  personId: string,
): Promise<void> {
  const row = sql.exec('SELECT token FROM github_identity').toArray()[0];
  dropIdentity(sql);
  if (typeof row?.token !== 'string') return;
  const key = (await importSealKey(config.tokenKey))!;
  const token = await unseal(key, sealContext(personId, 'token'), row.token);
  if (token !== null) await revokePersonToken(config.app, token);
}

// ---------- Trips to GitHub ---------------------------------------------------------------------------------------

export function addState(sql: ItemSql, hash: string, state: GithubState, now: number): void {
  sql.exec('DELETE FROM github_states WHERE at <= ?', now - CONNECT_STATE_TTL_MS);
  sql.exec(
    'INSERT INTO github_states (hash, kind, return_to, at) VALUES (?, ?, ?, ?)',
    hash,
    state.kind,
    state.returnTo,
    now,
  );
  sql.exec(
    `DELETE FROM github_states WHERE hash NOT IN
       (SELECT hash FROM github_states ORDER BY at DESC, rowid DESC LIMIT ?)`,
    GITHUB_STATES_MAX,
  );
}

/** The state once: spent by whoever asks first. */
export function spendState(sql: ItemSql, hash: string, now: number): GithubState | null {
  const row = sql
    .exec('DELETE FROM github_states WHERE hash = ? RETURNING kind, return_to, at', hash)
    .toArray()[0] as { kind: GithubStateKind; return_to: string; at: number } | undefined;
  if (!row || row.at <= now - CONNECT_STATE_TTL_MS) return null;
  return { kind: row.kind, returnTo: row.return_to };
}

// ---------- Installations -----------------------------------------------------------------------------------------

export const installationsOf = (sql: ItemSql): number[] =>
  sql
    .exec('SELECT installation_id FROM github_installations ORDER BY at, installation_id')
    .toArray()
    .map((r) => Number(r.installation_id));

export const addInstallation = (sql: ItemSql, id: number, now: number): void => {
  sql.exec(
    'INSERT OR IGNORE INTO github_installations (installation_id, at) VALUES (?, ?)',
    id,
    now,
  );
};

export const removeInstallation = (sql: ItemSql, id: number): void => {
  sql.exec('DELETE FROM github_installations WHERE installation_id = ?', id);
};
