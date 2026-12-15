// What a plan does with a pull request's, a check suite's, a check run's or a review's delivery (docs/specs/026-plan/github-pull-requests.md "Pull
// request state on cards", "GitHub triggers"; blueprint "Part 3" and "Part 4" `github-pulls.ts`): the state kept
// unless the plan holds a newer one, sent to every screen, and, when the pull request opened, merged, closed or its
// checks changed into failing or passing, the plan's GitHub-triggered rules queued on the cards it links. A stale
// delivery keeps nothing and starts nothing, so a rule never hears a pull request go backwards. A review changes what
// the card draws (who approved, who requested changes) and starts no rule (Work Tracker 1844).
import {
  cardMentions,
  heardOfChecks,
  heardOfPull,
  parsePullRequestUrl,
  pullRequestKey,
  pullRequestValues,
  typesOf,
  type ItemTypeDef,
  type PullRequestStatus,
} from '@liveplanner/items';
import type { PullRequestsRoomOp } from '@liveplanner/api-schema';
import type {
  DeliveredCheckRun,
  DeliveredCheckSuite,
  DeliveredPullRequest,
  DeliveredReview,
} from '../../github/github-payloads';
import { readPlanOutline } from '../plan-content';
import { fieldCardIds, mentionedCardIds } from './github-cards';
import {
  keysAtHead,
  statusesOf,
  upsertPull,
  upsertReview,
  upsertRun,
  upsertSuite,
} from './github-pulls-store';
import { hearsGithub, queueGithubRuns } from './github-runs';
import type { PlanEnv } from '../../types';

export type PullDeps = {
  env: PlanEnv;
  planId: string;
  // Hands new states to the room.
  send: (op: PullRequestsRoomOp) => void;
  // Whether the plan's kept list says the delivery's repository is private (absent: it can't say, so private).
  repositoryPrivate?: boolean;
};

// Private when either GitHub's delivery or the plan's kept list says so, or the list can't say: a repository made
// private since it connected never has its titles copied into the plan (automations.md "A private repository's
// title").
const isPrivate = (deps: PullDeps, delivered: boolean): boolean =>
  delivered || deps.repositoryPrivate !== false;

async function sendStates(deps: PullDeps, keys: readonly string[]): Promise<PullRequestStatus[]> {
  const upserts = await statusesOf(deps.env.PLAN_DB, keys);
  if (upserts.length) deps.send({ kind: 'pull-requests', upserts, removed: [] });
  return upserts;
}

const planTypes = async (env: PlanEnv, planId: string): Promise<readonly ItemTypeDef[]> =>
  typesOf((await readPlanOutline(env, planId)).itemTypes);

/** A `pull_request` delivery acted on: answers how many runs it queued. */
export async function actOnPullRequest(
  deps: PullDeps,
  deliveryId: string,
  action: string,
  pr: DeliveredPullRequest,
  now: number,
): Promise<number> {
  const { env, planId } = deps;
  const head = await readPlanOutline(env, planId);
  const numbers = cardMentions(`${pr.title}\n${pr.body}`, head.meta?.name ?? '');
  const mentioned = await mentionedCardIds(env, planId, numbers);
  if (!(await upsertPull(env.PLAN_DB, pr, mentioned, now))) {
    console.info('[github] pull.stale', { action });
    return 0;
  }
  await sendStates(deps, [pullRequestKey(pr.ref)]);
  const heard = heardOfPull(action, pr.state);
  if (heard === null || !hearsGithub(env)) return 0;
  const linked = [
    ...(await fieldCardIds(env, planId, typesOf(head.itemTypes), pr.ref)),
    ...mentioned,
  ];
  const pull = pullRequestValues(pr.ref, pr.title, isPrivate(deps, pr.private));
  return queueGithubRuns(env, heard, pull, linked, deliveryId, now);
}

/** A `check_suite` delivery acted on: its result kept, the pull requests at its commit sent again, and each whose
 *  checks changed into failing or passing starting its rules. Answers how many runs it queued. */
export const actOnCheckSuite = (
  deps: PullDeps,
  deliveryId: string,
  suite: DeliveredCheckSuite,
  now: number,
): Promise<number> =>
  actOnChecks(deps, deliveryId, suite, now, 'suite', () => upsertSuite(deps.env.PLAN_DB, suite));

/** A `check_run` delivery acted on, as a suite's is: the run kept (the latest of its name on its commit), the pull
 *  requests at its commit sent again, and each whose checks changed into failing or passing starting its rules. */
export const actOnCheckRun = (
  deps: PullDeps,
  deliveryId: string,
  run: DeliveredCheckRun,
  now: number,
): Promise<number> =>
  actOnChecks(deps, deliveryId, run, now, 'run', () => upsertRun(deps.env.PLAN_DB, run));

/** A `pull_request_review` delivery acted on: the reviewer's verdict kept and the pull request's state sent. */
export async function actOnReview(deps: PullDeps, review: DeliveredReview): Promise<void> {
  if (!(await upsertReview(deps.env.PLAN_DB, review))) {
    console.info('[github] review.unchanged', {});
    return;
  }
  await sendStates(deps, [pullRequestKey(review.ref)]);
}

async function actOnChecks(
  deps: PullDeps,
  deliveryId: string,
  at: { repoId: number; headSha: string; private: boolean },
  now: number,
  what: 'suite' | 'run',
  write: () => Promise<boolean>,
): Promise<number> {
  const { env, planId } = deps;
  const db = env.PLAN_DB;
  const keys = await keysAtHead(db, at.repoId, at.headSha);
  // The checks before, only when a rule could hear them change.
  const listening = hearsGithub(env) && keys.length > 0;
  const before = listening ? new Map((await statusesOf(db, keys)).map((s) => [s.key, s])) : null;
  if (!(await write())) {
    console.info(`[github] ${what}.stale`, {});
    return 0;
  }
  const after = keys.length ? await sendStates(deps, keys) : [];
  if (!before) return 0;
  let queued = 0;
  let types: readonly ItemTypeDef[] | null = null;
  for (const status of after) {
    const heard = heardOfChecks(before.get(status.key), status);
    const ref = heard ? parsePullRequestUrl(status.url) : null;
    if (!heard || !ref) continue;
    types ??= await planTypes(env, planId);
    const linked = [...(await fieldCardIds(env, planId, types, ref)), ...(status.cards ?? [])];
    const pull = pullRequestValues(ref, status.title, isPrivate(deps, at.private));
    queued += await queueGithubRuns(env, heard, pull, linked, deliveryId, now);
  }
  return queued;
}
