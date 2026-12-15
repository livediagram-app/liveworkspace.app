// Each pull request's latest state, its commits' check suites and runs, and its reviewers' verdicts, on the plan's own
// SQLite (github-schema.ts V23 and V50;
// docs/specs/026-plan/github-pull-requests.md "Pull request state on cards"; blueprint "Part 3"). Plain reads and
// writes: an older delivery than the one kept writes nothing, and both tables are trimmed to their caps.
import {
  CHECK_RUNS_KEPT,
  CHECK_SUITES_KEPT,
  FAILING_RUNS_NAMED,
  PULL_REQUEST_REVIEWERS_MAX,
  PULL_REQUEST_REVIEWS_KEPT,
  PULL_REQUESTS_KEPT,
  checksOfRuns,
  githubLoginOf,
  pullRequestKey,
  suiteCountsOf,
  pullRequestUrl,
  type PullRequestChecks,
  type PullRequestState,
  type PullRequestStatus,
} from '@liveplanner/items';
import type {
  DeliveredCheckRun,
  DeliveredCheckSuite,
  DeliveredPullRequest,
  DeliveredReview,
} from '../../github/github-payloads';

type PullRow = {
  key: string;
  url: string;
  title: string;
  state: string;
  cards: string;
  updated_at: number;
  checks: string | null;
  author: string | null;
  reviewers: string | null;
  runs: string | null;
  failing_runs: string | null;
  verdicts: string | null;
};

const STATES = new Set<string>(['draft', 'open', 'merged', 'closed']);
const CHECKS = new Set<string>(['running', 'passing', 'failing']);

// The kept reviewers' logins, each read again as a login.
function loginsOf(text: string | null): string[] {
  if (!text) return [];
  try {
    const v: unknown = JSON.parse(text);
    return Array.isArray(v) ? v.flatMap((l) => githubLoginOf(l) ?? []) : [];
  } catch {
    return [];
  }
}

function cardsOf(text: string | null): string[] {
  if (!text) return [];
  try {
    const v: unknown = JSON.parse(text);
    return Array.isArray(v) ? v.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

// The kept verdicts (`[[login, verdict], …]`, by login): who approved and who requested changes.
function verdictsOf(text: string | null): { approvedBy: string[]; changesRequestedBy: string[] } {
  const out = { approvedBy: [] as string[], changesRequestedBy: [] as string[] };
  if (!text) return out;
  try {
    const v: unknown = JSON.parse(text);
    for (const pair of Array.isArray(v) ? (v as unknown[]) : []) {
      if (!Array.isArray(pair)) continue;
      const [who, verdict] = pair as unknown[];
      const login = githubLoginOf(who);
      const list =
        verdict === 'approved'
          ? out.approvedBy
          : verdict === 'changes_requested'
            ? out.changesRequestedBy
            : null;
      if (login && list && list.length < PULL_REQUEST_REVIEWERS_MAX) list.push(login);
    }
  } catch {
    // A row that does not read shows no verdicts.
  }
  return out;
}

const resultsOf = (text: string | null): PullRequestChecks[] =>
  (text ?? '').split(',').filter((c): c is PullRequestChecks => CHECKS.has(c));

// Each row's head commit's suites and runs, folded: the checks of every suite and of every run at (repo, commit), each
// joined into one text; the failing runs' names (JSON, by name, the first FAILING_RUNS_NAMED); and its verdicts.
const STATUS_SELECT = `SELECT p.key, p.url, p.title, p.state, p.cards, p.updated_at, p.author, p.reviewers,
    (SELECT group_concat(s.checks) FROM github_check_suites s
      WHERE s.repo_id = p.repo_id AND s.head_sha = p.head_sha) AS checks,
    (SELECT group_concat(r.checks) FROM github_check_runs r
      WHERE r.repo_id = p.repo_id AND r.head_sha = p.head_sha) AS runs,
    (SELECT json_group_array(f.name) FROM (SELECT r.name FROM github_check_runs r
      WHERE r.repo_id = p.repo_id AND r.head_sha = p.head_sha AND r.checks = 'failing'
      ORDER BY r.name LIMIT ${FAILING_RUNS_NAMED}) f) AS failing_runs,
    (SELECT json_group_array(json_array(v.login, v.verdict)) FROM (SELECT login, verdict FROM github_pull_reviews
      WHERE key = p.key ORDER BY login) v) AS verdicts
  FROM github_pull_requests p`;

function statusOf(row: PullRow): PullRequestStatus | null {
  if (!STATES.has(row.state)) return null;
  const results = resultsOf(row.checks);
  const runResults = resultsOf(row.runs);
  const checks = checksOfRuns(results, runResults);
  const suites = suiteCountsOf(results);
  const runs = suiteCountsOf(runResults);
  const failingRuns = cardsOf(row.failing_runs);
  const cards = cardsOf(row.cards);
  const author = githubLoginOf(row.author);
  const reviewers = loginsOf(row.reviewers);
  const { approvedBy, changesRequestedBy } = verdictsOf(row.verdicts);
  return {
    key: row.key,
    url: row.url,
    title: row.title,
    state: row.state as PullRequestState,
    ...(checks ? { checks } : {}),
    ...(cards.length ? { cards } : {}),
    updatedAt: Number(row.updated_at),
    ...(suites ? { suites } : {}),
    ...(author ? { author } : {}),
    ...(reviewers.length ? { reviewers } : {}),
    ...(runs ? { runs } : {}),
    ...(failingRuns.length ? { failingRuns } : {}),
    ...(approvedBy.length ? { approvedBy } : {}),
    ...(changesRequestedBy.length ? { changesRequestedBy } : {}),
  };
}

/** The states of `keys` (null: every one kept), in no set order. */
export async function statusesOf(
  db: D1Database,
  keys: readonly string[] | null,
): Promise<PullRequestStatus[]> {
  if (keys !== null && keys.length === 0) return [];
  const res =
    keys === null
      ? await db.prepare(STATUS_SELECT).all<PullRow>()
      : await db
          .prepare(`${STATUS_SELECT} WHERE p.key IN (SELECT value FROM json_each(?))`)
          .bind(JSON.stringify(keys))
          .all<PullRow>();
  return (res.results ?? []).flatMap((r) => statusOf(r) ?? []);
}

/** The keys of the pull requests standing at `sha` in the repository. */
export async function keysAtHead(db: D1Database, repoId: number, sha: string): Promise<string[]> {
  const res = await db
    .prepare('SELECT key FROM github_pull_requests WHERE repo_id = ? AND head_sha = ?')
    .bind(repoId, sha)
    .all<{ key: string }>();
  return (res.results ?? []).map((r) => r.key);
}

/** The pull request kept, unless the plan holds a newer delivery of it; whether it wrote. Trims to PULL_REQUESTS_KEPT. */
export async function upsertPull(
  db: D1Database,
  pr: DeliveredPullRequest,
  cards: readonly string[],
  now: number,
): Promise<boolean> {
  const [written] = await db.batch([
    db
      .prepare(
        `INSERT INTO github_pull_requests
           (key, repo_id, url, title, state, head_sha, cards, updated_at, seen_at, author, reviewers)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT (key) DO UPDATE SET repo_id = excluded.repo_id, url = excluded.url, title = excluded.title,
           state = excluded.state, head_sha = excluded.head_sha, cards = excluded.cards,
           updated_at = excluded.updated_at, seen_at = excluded.seen_at,
           author = COALESCE(excluded.author, github_pull_requests.author), reviewers = excluded.reviewers
         WHERE excluded.updated_at >= github_pull_requests.updated_at`,
      )
      .bind(
        pullRequestKey(pr.ref),
        pr.repoId,
        pullRequestUrl(pr.ref),
        pr.title,
        pr.state,
        pr.headSha,
        JSON.stringify(cards),
        pr.updatedAt,
        now,
        pr.author ?? null,
        JSON.stringify(pr.reviewers),
      ),
    db
      .prepare(
        `DELETE FROM github_pull_requests WHERE key NOT IN
           (SELECT key FROM github_pull_requests ORDER BY seen_at DESC LIMIT ?)`,
      )
      .bind(PULL_REQUESTS_KEPT),
  ]);
  return Number(written?.meta.changes ?? 0) === 1;
}

/** The suite kept, unless the plan holds a newer delivery of it; whether it wrote. Trims to CHECK_SUITES_KEPT. */
export async function upsertSuite(db: D1Database, suite: DeliveredCheckSuite): Promise<boolean> {
  const [written] = await db.batch([
    db
      .prepare(
        `INSERT INTO github_check_suites (suite_id, repo_id, head_sha, checks, updated_at) VALUES (?, ?, ?, ?, ?)
         ON CONFLICT (suite_id) DO UPDATE SET repo_id = excluded.repo_id, head_sha = excluded.head_sha,
           checks = excluded.checks, updated_at = excluded.updated_at
         WHERE excluded.updated_at >= github_check_suites.updated_at`,
      )
      .bind(suite.suiteId, suite.repoId, suite.headSha, suite.checks, suite.updatedAt),
    db
      .prepare(
        `DELETE FROM github_check_suites WHERE suite_id NOT IN
           (SELECT suite_id FROM github_check_suites ORDER BY updated_at DESC LIMIT ?)`,
      )
      .bind(CHECK_SUITES_KEPT),
  ]);
  return Number(written?.meta.changes ?? 0) === 1;
}

/** The run kept, unless the plan holds a newer run of its name on its commit (a higher id: a re-run), or this run's
 *  completion; whether it wrote. Trims to CHECK_RUNS_KEPT. */
export async function upsertRun(db: D1Database, run: DeliveredCheckRun): Promise<boolean> {
  const [written] = await db.batch([
    db
      .prepare(
        `INSERT INTO github_check_runs (repo_id, head_sha, name, run_id, done, checks) VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT (repo_id, head_sha, name) DO UPDATE SET run_id = excluded.run_id, done = excluded.done,
           checks = excluded.checks
         WHERE excluded.run_id > github_check_runs.run_id
           OR (excluded.run_id = github_check_runs.run_id AND excluded.done >= github_check_runs.done)`,
      )
      .bind(run.repoId, run.headSha, run.name, run.runId, run.done ? 1 : 0, run.checks),
    db
      .prepare(
        `DELETE FROM github_check_runs WHERE run_id NOT IN
           (SELECT run_id FROM github_check_runs ORDER BY run_id DESC LIMIT ?)`,
      )
      .bind(CHECK_RUNS_KEPT),
  ]);
  return Number(written?.meta.changes ?? 0) === 1;
}

/** The review kept: an approval or changes requested is the reviewer's verdict unless a newer review of theirs is
 *  held; a dismissal drops theirs unless it is newer; a comment changes no verdict. The pull request's requested
 *  reviewers are taken from the review's delivery unless the plan holds a newer state. Whether anything changed.
 *  Trims to PULL_REQUEST_REVIEWS_KEPT. */
export async function upsertReview(db: D1Database, review: DeliveredReview): Promise<boolean> {
  const key = pullRequestKey(review.ref);
  const statements: D1PreparedStatement[] = [];
  if (review.verdict === 'approved' || review.verdict === 'changes_requested')
    statements.push(
      db
        .prepare(
          `INSERT INTO github_pull_reviews (key, login, repo_id, verdict, review_id) VALUES (?, ?, ?, ?, ?)
           ON CONFLICT (key, login) DO UPDATE SET repo_id = excluded.repo_id, verdict = excluded.verdict,
             review_id = excluded.review_id
           WHERE excluded.review_id >= github_pull_reviews.review_id`,
        )
        .bind(key, review.login, review.repoId, review.verdict, review.reviewId),
    );
  else if (review.verdict === 'dismissed')
    statements.push(
      db
        .prepare('DELETE FROM github_pull_reviews WHERE key = ? AND login = ? AND review_id <= ?')
        .bind(key, review.login, review.reviewId),
    );
  if (review.updatedAt !== undefined)
    statements.push(
      db
        .prepare(
          `UPDATE github_pull_requests SET reviewers = ?
           WHERE key = ? AND updated_at <= ? AND reviewers IS NOT ?`,
        )
        .bind(
          JSON.stringify(review.reviewers),
          key,
          review.updatedAt,
          JSON.stringify(review.reviewers),
        ),
    );
  if (statements.length === 0) return false;
  statements.push(
    db
      .prepare(
        `DELETE FROM github_pull_reviews WHERE review_id NOT IN
           (SELECT review_id FROM github_pull_reviews ORDER BY review_id DESC LIMIT ?)`,
      )
      .bind(PULL_REQUEST_REVIEWS_KEPT),
  );
  const done = await db.batch(statements);
  return done.slice(0, -1).some((r) => Number(r.meta.changes ?? 0) > 0);
}

/** The states (and suites) of `repoIds`' pull requests dropped (null: every one); answers the keys that went. */
export async function dropPulls(
  db: D1Database,
  repoIds: readonly number[] | null,
): Promise<string[]> {
  if (repoIds === null) {
    const [gone] = await db.batch([
      db.prepare('DELETE FROM github_pull_requests RETURNING key'),
      db.prepare('DELETE FROM github_check_suites'),
      db.prepare('DELETE FROM github_check_runs'),
      db.prepare('DELETE FROM github_pull_reviews'),
    ]);
    return ((gone?.results ?? []) as { key: string }[]).map((r) => r.key);
  }
  const ids = JSON.stringify(repoIds);
  const [gone] = await db.batch([
    db
      .prepare(
        'DELETE FROM github_pull_requests WHERE repo_id IN (SELECT value FROM json_each(?)) RETURNING key',
      )
      .bind(ids),
    db
      .prepare('DELETE FROM github_check_suites WHERE repo_id IN (SELECT value FROM json_each(?))')
      .bind(ids),
    db
      .prepare('DELETE FROM github_check_runs WHERE repo_id IN (SELECT value FROM json_each(?))')
      .bind(ids),
    db
      .prepare('DELETE FROM github_pull_reviews WHERE repo_id IN (SELECT value FROM json_each(?))')
      .bind(ids),
  ]);
  return ((gone?.results ?? []) as { key: string }[]).map((r) => r.key);
}
