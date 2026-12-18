// What has expired is deleted (liveworkspace/docs/specs/003-accounts/accounts.md "What has expired is deleted", Work
// Tracker 1948): each kind past its time goes, and nothing live, nothing inside its keep, and nothing whose date can't
// be read is ever touched.
import type { DatabaseSync } from 'node:sqlite';
import { beforeEach, describe, expect, it } from 'vitest';
import { EXPIRED_KEEP_MS, EXPIRED_SWEEP_LIMIT, sweepExpired } from './expired-sweep.ts';
import { addClient, addUser, testD1 } from './test-d1.ts';

const DAY = 24 * 60 * 60 * 1000;
const NOW = Date.UTC(2026, 11, 18, 9, 17);
const iso = (ms: number) => new Date(ms).toISOString();

let db: D1Database;
let sql: DatabaseSync;

const ids = (table: string) =>
  (sql.prepare(`SELECT id FROM ${table} ORDER BY id`).all() as { id: string }[]).map((r) => r.id);

beforeEach(() => {
  ({ db, sql } = testD1());
  addUser(sql, { id: 'user_ada', email: 'ada@example.com' });
  addClient(sql, 'liveplanner', null);
});

function session(id: string, expiresAt: string | number) {
  sql
    .prepare(
      `INSERT INTO session (id, expiresAt, token, createdAt, updatedAt, ipAddress, userAgent, userId)
       VALUES (?, ?, ?, '2026', '2026', '203.0.113.9', 'Firefox', 'user_ada')`,
    )
    .run(id, expiresAt, `token-${id}`);
}

function refresh(id: string, expiresAt: string, revoked: string | null = null, sessionId?: string) {
  sql
    .prepare(
      `INSERT INTO oauthRefreshToken (id, token, clientId, sessionId, userId, expiresAt, createdAt, revoked, scopes)
       VALUES (?, ?, 'liveplanner', ?, 'user_ada', ?, '2026', ?, 'openid')`,
    )
    .run(id, `rt-${id}`, sessionId ?? null, expiresAt, revoked);
}

function access(id: string, expiresAt: string, refreshId: string | null = null) {
  sql
    .prepare(
      `INSERT INTO oauthAccessToken (id, token, clientId, userId, refreshId, expiresAt, createdAt, scopes)
       VALUES (?, ?, 'liveplanner', 'user_ada', ?, ?, '2026', 'openid')`,
    )
    .run(id, `at-${id}`, refreshId, expiresAt);
}

describe('sweepExpired', () => {
  it('deletes sessions a week past expiry, keeping live ones, recent ones, unreadable ones and any a live app token names', async () => {
    const keep = EXPIRED_KEEP_MS.session;
    session('s-old', iso(NOW - keep - DAY));
    session('s-old-ms', NOW - keep - DAY);
    session('s-recent', iso(NOW - keep + DAY));
    session('s-live', iso(NOW + DAY));
    session('s-garbled', 'not a date');
    // Expired long ago, but an app's refresh token issued under it still works.
    session('s-held', iso(NOW - keep - DAY));
    refresh('r-live', iso(NOW + 30 * DAY), null, 's-held');
    // Expired long ago, named only by a refresh token that no longer works.
    session('s-dead-token', iso(NOW - keep - DAY));
    refresh('r-revoked', iso(NOW + 30 * DAY), iso(NOW - DAY), 's-dead-token');

    const swept = await sweepExpired(db, NOW);

    expect(swept.session).toBe(3);
    expect(ids('session')).toEqual(['s-garbled', 's-held', 's-live', 's-recent']);
    // The revoked token's own week isn't up, so it stays, its session gone from under it.
    expect(
      sql.prepare(`SELECT sessionId FROM oauthRefreshToken WHERE id = 'r-revoked'`).get(),
    ).toEqual({ sessionId: null });
  });

  it('deletes OAuth tokens a week past expiry or revocation, a refresh token taking its access tokens with it', async () => {
    const keep = EXPIRED_KEEP_MS.oauthRefreshToken;
    refresh('r-expired', iso(NOW - keep - DAY));
    refresh('r-revoked', iso(NOW + 30 * DAY), iso(NOW - keep - DAY));
    refresh('r-revoked-lately', iso(NOW + 30 * DAY), iso(NOW - DAY));
    refresh('r-live', iso(NOW + 30 * DAY));
    access('a-old', iso(NOW - EXPIRED_KEEP_MS.oauthAccessToken - DAY));
    access('a-recent', iso(NOW - DAY));
    access('a-live', iso(NOW + 600_000), 'r-live');
    access('a-of-revoked', iso(NOW + 600_000), 'r-revoked');

    const swept = await sweepExpired(db, NOW);

    expect(swept).toMatchObject({ oauthAccessToken: 1, oauthRefreshToken: 2 });
    expect(ids('oauthRefreshToken')).toEqual(['r-live', 'r-revoked-lately']);
    expect(ids('oauthAccessToken')).toEqual(['a-live', 'a-recent']);
  });

  it('deletes API tokens 30 days after they expired or were revoked', async () => {
    const keep = EXPIRED_KEEP_MS.apiToken;
    const token = (id: string, expiresAt: number, revokedAt: number | null = null) =>
      sql
        .prepare(
          `INSERT INTO api_token (id, userId, tokenHash, name, createdAt, expiresAt, revokedAt)
           VALUES (?, 'user_ada', ?, 'CLI', 1, ?, ?)`,
        )
        .run(id, `hash-${id}`, expiresAt, revokedAt);
    token('t-expired', NOW - keep - DAY);
    token('t-revoked', NOW + 90 * DAY, NOW - keep - DAY);
    token('t-expired-lately', NOW - DAY);
    token('t-revoked-lately', NOW + 90 * DAY, NOW - DAY);
    token('t-live', NOW + 90 * DAY);

    expect((await sweepExpired(db, NOW)).apiToken).toBe(2);
    expect(ids('api_token')).toEqual(['t-expired-lately', 't-live', 't-revoked-lately']);
  });

  it('deletes sign-in and deletion codes a day past expiry', async () => {
    const code = (id: string, expiresAt: string) =>
      sql
        .prepare(
          `INSERT INTO verification (id, identifier, value, expiresAt, createdAt, updatedAt)
           VALUES (?, 'sign-in-otp-ada@example.com', '123456:0', ?, '2026', '2026')`,
        )
        .run(id, expiresAt);
    code('v-old', iso(NOW - EXPIRED_KEEP_MS.verification - 60_000));
    code('v-recent', iso(NOW - 60_000));
    code('v-live', iso(NOW + 300_000));

    expect((await sweepExpired(db, NOW)).verification).toBe(1);
    expect(ids('verification')).toEqual(['v-live', 'v-recent']);
  });

  it('deletes invitations nobody can answer 90 days on, and never an open invitation or a member', async () => {
    sql
      .prepare(
        `INSERT INTO team (id, name, createdAt, updatedAt, rev) VALUES ('team_1', 'Design', 1, 1, 1)`,
      )
      .run();
    const member = (id: string, status: string, updatedAt: number, userId: string | null = null) =>
      sql
        .prepare(
          `INSERT INTO team_member (id, teamId, userId, email, role, status, createdAt, updatedAt, rev)
           VALUES (?, 'team_1', ?, ?, 'member', ?, 1, ?, 1)`,
        )
        .run(id, userId, `${id}@example.com`, status, updatedAt);
    const old = NOW - EXPIRED_KEEP_MS.invitation - DAY;
    member('m-declined', 'declined', old);
    member('m-withdrawn', 'removed', old);
    member('m-declined-lately', 'declined', NOW - DAY);
    member('m-open', 'invited', old);
    member('m-joined', 'joined', old, 'user_ada');
    member('m-left', 'removed', old, 'user_ada');

    expect((await sweepExpired(db, NOW)).invitation).toBe(2);
    expect(ids('team_member')).toEqual(['m-declined-lately', 'm-joined', 'm-left', 'm-open']);
  });

  it('works through a backlog a chunk at a time, up to the limit a run', async () => {
    const insert = sql.prepare(
      `INSERT INTO session (id, expiresAt, token, createdAt, updatedAt, userId)
       VALUES (?, ?, ?, '2026', '2026', 'user_ada')`,
    );
    const expired = iso(NOW - EXPIRED_KEEP_MS.session - DAY);
    const total = EXPIRED_SWEEP_LIMIT + 700;
    sql.exec('BEGIN');
    for (let i = 0; i < total; i++) insert.run(`s-${i}`, expired, `token-${i}`);
    sql.exec('COMMIT');

    expect((await sweepExpired(db, NOW)).session).toBe(EXPIRED_SWEEP_LIMIT);
    expect(ids('session')).toHaveLength(700);
    expect((await sweepExpired(db, NOW)).session).toBe(700);
    expect(await sweepExpired(db, NOW)).toEqual({
      session: 0,
      oauthAccessToken: 0,
      oauthRefreshToken: 0,
      apiToken: 0,
      verification: 0,
      invitation: 0,
    });
  });
});
