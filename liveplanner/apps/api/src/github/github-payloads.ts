// What a plan keeps of a `pull_request`, `pull_request_review`, `check_suite` or `check_run` delivery (docs/specs/026-plan/github-pull-requests.md "Pull
// request state on cards"; blueprint "Part 3" "Reading a delivery"). Pure: the payload is GitHub's, verified, but read
// as untrusted shapes all the same, lengths capped and the address rebuilt from parsed parts.
import {
  CHECK_RUN_NAME_MAX,
  MENTION_TEXT_MAX,
  PULL_REQUEST_REVIEWERS_MAX,
  githubLoginOf,
  PULL_REQUEST_TITLE_MAX,
  parsePullRequestUrl,
  type PullRequestChecks,
  type PullRequestRef,
  type PullRequestState,
} from '@liveplanner/items';
import { cutText } from '@liveworkspace/model-core/text-cut';

/** A GitHub id: a positive safe integer, or undefined. */
export const githubId = (value: unknown): number | undefined =>
  typeof value === 'number' && Number.isSafeInteger(value) && value > 0 ? value : undefined;

export type DeliveredPullRequest = {
  repoId: number;
  ref: PullRequestRef;
  title: string;
  body: string;
  state: PullRequestState;
  headSha: string;
  updatedAt: number;
  // Whether GitHub says its repository is private: true unless the delivery says `false` (a run's values keep a
  // private repository's title out of the plan, automations.md "A private repository's title").
  private: boolean;
  // Who opened it (`user.login`), and who a review is still requested from (`requested_reviewers[].login`).
  author?: string;
  reviewers: string[];
};

export type DeliveredCheckSuite = {
  repoId: number;
  suiteId: number;
  headSha: string;
  checks: PullRequestChecks;
  updatedAt: number;
  private: boolean;
};

/** A `check_run` delivery's run: the latest of its name on its commit is what a card counts (Work Tracker 1844). */
export type DeliveredCheckRun = {
  repoId: number;
  runId: number;
  name: string;
  headSha: string;
  checks: PullRequestChecks;
  // Whether GitHub says it completed: a completed run is never undone by a later queued or in-progress delivery.
  done: boolean;
  private: boolean;
};

/** A reviewer's verdict as a review delivers it; `commented` changes none, `dismissed` drops theirs. */
export type ReviewVerdict = 'approved' | 'changes_requested' | 'commented' | 'dismissed';

/** A `pull_request_review` delivery's review (Work Tracker 1844). */
export type DeliveredReview = {
  repoId: number;
  ref: PullRequestRef;
  login: string;
  reviewId: number;
  verdict: ReviewVerdict;
  // The pull request's reviews still requested, as the review's delivery names them, and its `updated_at`.
  reviewers: string[];
  updatedAt?: number;
  private: boolean;
};

const field = (value: unknown, key: string): unknown =>
  typeof value === 'object' && value !== null ? Reflect.get(value, key) : undefined;

// A repository's `private`, failing closed: only an explicit `false` reads public.
const privateOf = (repo: unknown): boolean => field(repo, 'private') !== false;

const textOf = (value: unknown, max: number): string =>
  typeof value === 'string' ? cutText(value, max) : '';

// A commit's id: 7 to 64 hex digits (SHA-1 or SHA-256), lower-cased.
function shaOf(value: unknown): string | undefined {
  if (typeof value !== 'string' || value.length < 7 || value.length > 64) return undefined;
  const sha = value.toLowerCase();
  for (let i = 0; i < sha.length; i += 1) {
    const c = sha.charCodeAt(i);
    if (!((c >= 48 && c <= 57) || (c >= 97 && c <= 102))) return undefined;
  }
  return sha;
}

// An ISO time as ms, or undefined.
function timeOf(value: unknown): number | undefined {
  if (typeof value !== 'string' || value.length > 40) return undefined;
  const at = Date.parse(value);
  return Number.isFinite(at) ? at : undefined;
}

function stateOf(pr: unknown): PullRequestState {
  if (field(pr, 'merged') === true || typeof field(pr, 'merged_at') === 'string') return 'merged';
  if (field(pr, 'state') === 'closed') return 'closed';
  return field(pr, 'draft') === true ? 'draft' : 'open';
}

// The pull request a delivery is about: its repository's id and its address, rebuilt from GitHub's name and number so
// it reads as any pasted one does; null when either does not read.
function pullOf(payload: unknown): { repoId: number; ref: PullRequestRef } | null {
  const repo = field(payload, 'repository');
  const repoId = githubId(field(repo, 'id'));
  const number = githubId(field(field(payload, 'pull_request'), 'number'));
  const fullName = field(repo, 'full_name');
  if (repoId === undefined || number === undefined || typeof fullName !== 'string') return null;
  if (fullName.length > 140) return null;
  const ref = parsePullRequestUrl(`https://github.com/${fullName}/pull/${number}`);
  return ref ? { repoId, ref } : null;
}

/** A `pull_request` delivery's pull request, or null when a part a plan needs does not read. */
export function readPullRequest(payload: unknown): DeliveredPullRequest | null {
  const repo = field(payload, 'repository');
  const pr = field(payload, 'pull_request');
  const at = pullOf(payload);
  const headSha = shaOf(field(field(pr, 'head'), 'sha'));
  const updatedAt = timeOf(field(pr, 'updated_at'));
  if (!at || headSha === undefined || updatedAt === undefined) return null;
  const { repoId, ref } = at;
  const author = githubLoginOf(field(field(pr, 'user'), 'login'));
  return {
    repoId,
    ref,
    title: textOf(field(pr, 'title'), PULL_REQUEST_TITLE_MAX),
    body: textOf(field(pr, 'body'), MENTION_TEXT_MAX),
    state: stateOf(pr),
    headSha,
    updatedAt,
    private: privateOf(repo),
    ...(author ? { author } : {}),
    reviewers: reviewersOf(field(pr, 'requested_reviewers')),
  };
}

// The logins a review is requested from, each read as a login, at most PULL_REQUEST_REVIEWERS_MAX.
function reviewersOf(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const out: string[] = [];
  for (const r of value.slice(0, PULL_REQUEST_REVIEWERS_MAX)) {
    const login = githubLoginOf(field(r, 'login'));
    if (login && !out.includes(login)) out.push(login);
  }
  return out;
}

// The conclusions a suite passes with (spec "Pull request state on cards"); any other completed one fails.
const PASSING = new Set(['success', 'neutral', 'skipped']);

// A suite's or a run's result: running until it completed, then passing or failing by its conclusion.
function resultOf(check: unknown): PullRequestChecks {
  const conclusion = field(check, 'conclusion');
  if (field(check, 'status') !== 'completed') return 'running';
  return typeof conclusion === 'string' && PASSING.has(conclusion) ? 'passing' : 'failing';
}

/** A `check_suite` delivery's suite, or null when a part a plan needs does not read. */
export function readCheckSuite(payload: unknown): DeliveredCheckSuite | null {
  const suite = field(payload, 'check_suite');
  const repoId = githubId(field(field(payload, 'repository'), 'id'));
  const suiteId = githubId(field(suite, 'id'));
  const headSha = shaOf(field(suite, 'head_sha'));
  const updatedAt = timeOf(field(suite, 'updated_at'));
  if (repoId === undefined || suiteId === undefined) return null;
  if (headSha === undefined || updatedAt === undefined) return null;
  const checks = resultOf(suite);
  return {
    repoId,
    suiteId,
    headSha,
    checks,
    updatedAt,
    private: privateOf(field(payload, 'repository')),
  };
}

/** A `check_run` delivery's run, or null when a part a plan needs does not read. */
export function readCheckRun(payload: unknown): DeliveredCheckRun | null {
  const run = field(payload, 'check_run');
  const repo = field(payload, 'repository');
  const repoId = githubId(field(repo, 'id'));
  const runId = githubId(field(run, 'id'));
  const headSha = shaOf(field(run, 'head_sha'));
  const name = textOf(field(run, 'name'), CHECK_RUN_NAME_MAX).trim();
  if (repoId === undefined || runId === undefined || headSha === undefined || !name) return null;
  return {
    repoId,
    runId,
    name,
    headSha,
    checks: resultOf(run),
    done: field(run, 'status') === 'completed',
    private: privateOf(repo),
  };
}

const VERDICTS = new Set<string>(['approved', 'changes_requested', 'commented']);

/** A `pull_request_review` delivery's review, or null when a part a plan needs does not read. A dismissal reads as
 *  `dismissed` whatever the review's state says. */
export function readReview(payload: unknown, action: string): DeliveredReview | null {
  const at = pullOf(payload);
  const review = field(payload, 'review');
  const reviewId = githubId(field(review, 'id'));
  const login = githubLoginOf(field(field(review, 'user'), 'login'));
  const state = field(review, 'state');
  const said = typeof state === 'string' && state.length <= 32 ? state.toLowerCase() : '';
  const verdict = action === 'dismissed' ? 'dismissed' : VERDICTS.has(said) ? said : null;
  if (!at || reviewId === undefined || !login || !verdict) return null;
  const pr = field(payload, 'pull_request');
  const updatedAt = timeOf(field(pr, 'updated_at'));
  return {
    ...at,
    login,
    reviewId,
    verdict: verdict as ReviewVerdict,
    reviewers: reviewersOf(field(pr, 'requested_reviewers')),
    ...(updatedAt !== undefined ? { updatedAt } : {}),
    private: privateOf(field(payload, 'repository')),
  };
}
