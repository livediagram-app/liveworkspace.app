// What has expired is deleted (liveworkspace/docs/specs/003-accounts/accounts.md "What has expired is deleted", Work
// Tracker 1948): sign-in sessions (they hold an IP address and a browser), apps' OAuth access and refresh tokens, API
// tokens, sign-in and deletion codes, and team invitations nobody can answer any more, each kept a stated while after
// it stops working and then deleted by the daily run (the hourly cron's 09:17 UTC run, index.ts).
//
// Nothing live is ever touched: every statement checks the row is past its time as it deletes it. Better Auth keeps
// its dates as ISO text in D1 (a number is read as milliseconds, as own-sessions.ts reads them); a date that reads as
// neither keeps its row. Each kind goes at most EXPIRED_SWEEP_LIMIT a run, oldest first, so a backlog drains over the
// following days within one run's D1 limits.

const DAY_MS = 24 * 60 * 60 * 1000;

// How long each kind is kept after it stops working (the Privacy Policy states these).
export const EXPIRED_KEEP_MS = {
  session: 7 * DAY_MS,
  oauthAccessToken: 7 * DAY_MS,
  oauthRefreshToken: 7 * DAY_MS,
  apiToken: 30 * DAY_MS,
  verification: 1 * DAY_MS,
  invitation: 90 * DAY_MS,
} as const;

// Rows of each kind deleted per run, at most.
export const EXPIRED_SWEEP_LIMIT = 5_000;
// Rows per statement: a statement deletes a chunk, run until a chunk comes back short or the limit is reached.
const CHUNK = 500;

export type ExpiredSweep = Record<keyof typeof EXPIRED_KEEP_MS, number>;

// Whether a Better Auth date column is before a moment: compared as milliseconds when it is a number, as a parsed date
// when it is text (julianday, which is NULL for text it can't read, so the row stays), and never when it is NULL.
// Binds the moment twice: as milliseconds, then as ISO text.
const before = (column: string) =>
  `(CASE typeof(${column})
      WHEN 'integer' THEN ${column} < ?
      WHEN 'real' THEN ${column} < ?
      WHEN 'text' THEN julianday(${column}) < julianday(?)
    END)`;
const momentOf = (ms: number) => [ms, ms, new Date(ms).toISOString()] as const;

// A Better Auth date that is NULL or still ahead of now: a refresh token not revoked, or not yet expired.
const LIVE_REFRESH = `(r.revoked IS NULL AND NOT COALESCE(${before('r.expiresAt')}, 0))`;

type Statement = { kind: keyof ExpiredSweep; prepare: (db: D1Database) => D1PreparedStatement };

function statements(now: number): Statement[] {
  const cutoff = (kind: keyof typeof EXPIRED_KEEP_MS) => momentOf(now - EXPIRED_KEEP_MS[kind]);
  const nowMoment = momentOf(now);
  const chunk = (table: string, where: string, ...binds: (string | number)[]) => ({
    prepare: (db: D1Database) =>
      db
        .prepare(
          `DELETE FROM ${table} WHERE rowid IN (SELECT rowid FROM ${table} WHERE ${where} LIMIT ?)`,
        )
        .bind(...binds, CHUNK),
  });
  return [
    // A session expired a week ago, unless an app's refresh token that still works names it (the session ending would
    // not end that token, but it would lose the session it was issued under).
    {
      kind: 'session',
      ...chunk(
        'session',
        `${before('expiresAt')} AND NOT EXISTS (
           SELECT 1 FROM oauthRefreshToken r WHERE r.sessionId = session.id AND ${LIVE_REFRESH})`,
        ...cutoff('session'),
        ...nowMoment,
      ),
    },
    {
      kind: 'oauthAccessToken',
      ...chunk('oauthAccessToken', before('expiresAt'), ...cutoff('oauthAccessToken')),
    },
    // A refresh token expired or revoked a week ago. Its access tokens cascade: none outlives it by more than an hour.
    {
      kind: 'oauthRefreshToken',
      ...chunk(
        'oauthRefreshToken',
        `(${before('expiresAt')} OR ${before('revoked')})`,
        ...cutoff('oauthRefreshToken'),
        ...cutoff('oauthRefreshToken'),
      ),
    },
    // API tokens keep milliseconds (tokens.ts): expired, or revoked, 30 days ago.
    {
      kind: 'apiToken',
      ...chunk(
        'api_token',
        '(expiresAt < ? OR revokedAt < ?)',
        now - EXPIRED_KEEP_MS.apiToken,
        now - EXPIRED_KEEP_MS.apiToken,
      ),
    },
    // Sign-in and account deletion codes, a day past their expiry.
    {
      kind: 'verification',
      ...chunk('verification', before('expiresAt'), ...cutoff('verification')),
    },
    // Invitations nobody can answer: declined (by the person or the 28 days running out) or withdrawn (a removed row
    // with no account; a closed account's rows are among them, and name no one by then), 90 days after their last
    // change. A member who left keeps their row: it holds their account.
    {
      kind: 'invitation',
      ...chunk(
        'team_member',
        `(status = 'declined' OR (status = 'removed' AND userId IS NULL)) AND updatedAt < ?`,
        now - EXPIRED_KEEP_MS.invitation,
      ),
    },
  ];
}

/** One daily run: each kind past its time deleted, up to EXPIRED_SWEEP_LIMIT each. Answers how many of each went. */
export async function sweepExpired(db: D1Database, now = Date.now()): Promise<ExpiredSweep> {
  const swept: ExpiredSweep = {
    session: 0,
    oauthAccessToken: 0,
    oauthRefreshToken: 0,
    apiToken: 0,
    verification: 0,
    invitation: 0,
  };
  for (const { kind, prepare } of statements(now)) {
    while (swept[kind] < EXPIRED_SWEEP_LIMIT) {
      const result = await prepare(db).run();
      const changes = result.meta.changes ?? 0;
      swept[kind] += changes;
      if (changes < CHUNK) break;
    }
  }
  return swept;
}
