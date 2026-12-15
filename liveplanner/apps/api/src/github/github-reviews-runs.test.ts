import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CHECK_RUNS_KEPT,
  PULL_REQUEST_REVIEWS_KEPT,
  defaultCatalogue,
  type AutomationRun,
  type Item,
  type PullRequestStatus,
} from '@liveplanner/items';
import type { ItemsResponse } from '@liveplanner/api-schema';
import { endRepeatWorld } from '../plan-room/test-repeat-world';
import { upsertReview, upsertRun } from '../plan-room/github/github-pulls-store';
import { readCheckRun, readReview } from './github-payloads';
import {
  connection,
  githubWorld,
  prPayload,
  reviewPayload,
  runPayload,
  suitePayload,
  type GithubWorld,
  type PrPayload,
} from './test-github-world';

// Reviews given and each check run (docs/specs/026-plan/github-pull-requests.md "What a delivery keeps"; blueprint
// "Part 7", Work Tracker 1844), through the real worker and the plan's room: signed `pull_request_review` and
// `check_run` deliveries kept, a re-run replacing its name, an older delivery ignored, verdicts newest first and
// dismissed, and every screen told.
vi.mock(
  '../auth/accounts',
  async () => (await import('../plan-room/test-accounts-mock')).accountsMock,
);

let w: GithubWorld;
let broadcasts: unknown[];
beforeEach(async () => {
  vi.spyOn(console, 'info').mockImplementation(() => undefined);
  w = await githubWorld(['A']);
  await w.seed('A', connection(7, [{ id: 11 }]));
  const catalogue = structuredClone(defaultCatalogue()) as unknown as {
    types: { id: string; custom?: unknown[] }[];
  };
  const task = catalogue.types.find((t) => t.id === 'task')!;
  task.custom = [
    ...(task.custom ?? []),
    { id: 'f-pr', label: 'Pull Request', kind: 'pullrequest' },
  ];
  const put = await w.send('PUT', '/api/projects/A/item-types', { itemTypes: catalogue });
  if (put.status !== 200) throw new Error(`item types answered ${put.status}`);
  broadcasts = [];
  const room = w.plans.get('A')!.room;
  const real = room.broadcastOrderedSystemOp.bind(room);
  vi.spyOn(room, 'broadcastOrderedSystemOp').mockImplementation((op: unknown) => {
    broadcasts.push(op);
    real(op);
  });
});
afterEach(() => {
  vi.restoreAllMocks();
  endRepeatWorld();
});

const URL42 = 'https://github.com/acme/repo-11/pull/42';
const linked = () =>
  w
    .send('POST', '/api/projects/A/items', {
      type: 'task',
      fields: { title: 'Card', 'f-pr': URL42 },
      place: { status: 'todo' },
    })
    .then(async (r) => (await r.json<{ item: Item }>()).item);
const pr = async (o: PrPayload = {}) =>
  expect((await w.deliver('pull_request', prPayload(o))).status).toBe(202);
const run = async (o: Parameters<typeof runPayload>[0] = {}) =>
  (await w.deliver('check_run', runPayload(o))).json<{ delivered: number }>();
const review = async (o: Parameters<typeof reviewPayload>[0] = {}) =>
  (await w.deliver('pull_request_review', reviewPayload(o))).json<{ delivered: number }>();
const stateOf = async (): Promise<PullRequestStatus | undefined> =>
  (await (await w.send('GET', '/api/projects/A/items')).json<ItemsResponse>()).pullRequests?.find(
    (s) => s.key === 'acme/repo-11#42',
  );
const sent = () =>
  broadcasts.filter((op) => (op as { kind: string }).kind === 'pull-requests') as {
    upserts: PullRequestStatus[];
  }[];

describe('check runs', () => {
  it('are counted by result, the failing ones named, and fold with the suites', async () => {
    await linked();
    await pr();
    expect(await run({ runId: 1, name: 'lint' })).toEqual({ delivered: 1 });
    await run({ runId: 2, name: 'unit', status: 'in_progress', conclusion: null });
    await run({ runId: 3, name: 'e2e', conclusion: 'failure' });
    await run({ runId: 4, name: 'build', conclusion: 'cancelled' });
    const s = await stateOf();
    expect(s?.runs).toEqual({ passing: 1, running: 1, failing: 2 });
    expect(s?.failingRuns).toEqual(['build', 'e2e']);
    expect(s?.checks).toBe('failing');
    // The suites are still counted as before.
    expect(s?.suites).toBeUndefined();
    expect(sent().at(-1)!.upserts[0]?.runs).toEqual({ passing: 1, running: 1, failing: 2 });
  });

  it('read running while every run passed and no suite has completed, then passing', async () => {
    await linked();
    await pr();
    await run({ runId: 1, name: 'lint' });
    expect((await stateOf())?.checks).toBe('running');
    await w.deliver('check_suite', suitePayload({ suiteId: 1 }));
    expect((await stateOf())?.checks).toBe('passing');
  });

  it('a re-run replaces its name, and an older delivery of a run changes nothing', async () => {
    await linked();
    await pr();
    await run({ runId: 10, name: 'e2e', conclusion: 'failure' });
    await run({ runId: 11, name: 'e2e', status: 'queued', conclusion: null });
    expect((await stateOf())?.runs).toEqual({ passing: 0, running: 1, failing: 0 });
    await run({ runId: 11, name: 'e2e' });
    // The run's own queued delivery, late, and the old run's, are both older.
    const before = sent().length;
    await run({ runId: 11, name: 'e2e', status: 'in_progress', conclusion: null });
    await run({ runId: 10, name: 'e2e', conclusion: 'failure' });
    expect(sent().length).toBe(before);
    expect((await stateOf())?.runs).toEqual({ passing: 1, running: 0, failing: 0 });
    expect((await stateOf())?.failingRuns).toBeUndefined();
  });

  it('start a new commit with none', async () => {
    await linked();
    await pr({ sha: 'aaaaaaa' });
    await run({ sha: 'aaaaaaa' });
    await pr({ action: 'synchronize', sha: 'bbbbbbb', at: '2026-11-12T10:03:00Z' });
    expect((await stateOf())?.runs).toBeUndefined();
  });

  it('turn a GitHub trigger on checks failing', async () => {
    await w.rule({
      name: 'Flag Failing',
      trigger: { kind: 'pull_request_checks', result: 'failing' },
      steps: [{ kind: 'flag' }],
    });
    const c = await linked();
    await pr();
    await run({ runId: 1, name: 'unit', status: 'in_progress', conclusion: null });
    await run({ runId: 1, name: 'unit', conclusion: 'failure' });
    await w.plans.get('A')!.room.alarm();
    const card = (await w.items('A')).find((i) => i.id === c.id)!;
    expect(card.fields['flagged']).toBe(true);
    const runs = (await (await w.call('GET', '/runs')).json<{ runs: AutomationRun[] }>()).runs;
    expect(runs.filter((r) => r.ruleName === 'Flag Failing')).toHaveLength(1);
  });

  it('keep the plan’s most recent runs', async () => {
    const db = w.planEnv('A').PLAN_DB;
    const one = readCheckRun(runPayload())!;
    for (let n = 1; n <= CHECK_RUNS_KEPT + 2; n += 1)
      await upsertRun(db, { ...one, runId: n, name: `r${n}` });
    const kept = await db.prepare('SELECT run_id FROM github_check_runs').all<{ run_id: number }>();
    expect(kept.results.length).toBe(CHECK_RUNS_KEPT);
    expect(kept.results.some((r) => r.run_id === 1)).toBe(false);
  }, 120_000);
});

describe('reviews', () => {
  it('keep each reviewer’s latest verdict, and drop who reviewed from the requested', async () => {
    await linked();
    await pr({ reviewers: ['ana', 'kim', 'leo'] });
    expect(await review({ reviewId: 1, login: 'ana', reviewers: ['kim', 'leo'] })).toEqual({
      delivered: 1,
    });
    await review({ reviewId: 2, login: 'kim', state: 'changes_requested', reviewers: ['leo'] });
    let s = await stateOf();
    expect(s).toMatchObject({
      approvedBy: ['ana'],
      changesRequestedBy: ['kim'],
      reviewers: ['leo'],
    });
    // kim approves after; a comment changes no verdict.
    await review({ reviewId: 3, login: 'kim' });
    await review({ reviewId: 4, login: 'ana', state: 'commented' });
    s = await stateOf();
    expect(s?.approvedBy).toEqual(['ana', 'kim']);
    expect(s?.changesRequestedBy).toBeUndefined();
    // An older review of kim's, late, changes nothing.
    await review({ reviewId: 2, login: 'kim', state: 'changes_requested', reviewers: ['leo'] });
    expect((await stateOf())?.approvedBy).toEqual(['ana', 'kim']);
  });

  it('a dismissal drops the verdict it dismissed, never a newer one', async () => {
    await linked();
    await pr();
    await review({ reviewId: 5, login: 'ana' });
    await review({ reviewId: 4, login: 'ana', action: 'dismissed', state: 'dismissed' });
    expect((await stateOf())?.approvedBy).toEqual(['ana']);
    await review({ reviewId: 5, login: 'ana', action: 'dismissed', state: 'dismissed' });
    expect((await stateOf())?.approvedBy).toBeUndefined();
  });

  it('keeps the requested reviewers a newer pull request delivery holds', async () => {
    await linked();
    await pr({ reviewers: ['leo'], at: '2026-11-12T11:00:00Z' });
    await review({ reviewId: 1, reviewers: [], at: '2026-11-12T10:30:00Z' });
    expect((await stateOf())?.reviewers).toEqual(['leo']);
  });

  it('are kept for a pull request no delivery has named yet, and answered once it does', async () => {
    await linked();
    await review({ reviewId: 1 });
    expect(await stateOf()).toBeUndefined();
    await pr();
    expect((await stateOf())?.approvedBy).toEqual(['ana']);
  });

  it('keep the plan’s most recent verdicts', async () => {
    const db = w.planEnv('A').PLAN_DB;
    const one = readReview(reviewPayload(), 'submitted')!;
    for (let n = 1; n <= PULL_REQUEST_REVIEWS_KEPT + 2; n += 1)
      await upsertReview(db, { ...one, reviewId: n, login: `p${n}` });
    const kept = await db
      .prepare('SELECT review_id FROM github_pull_reviews')
      .all<{ review_id: number }>();
    expect(kept.results.length).toBe(PULL_REQUEST_REVIEWS_KEPT);
    expect(kept.results.some((r) => r.review_id === 1)).toBe(false);
  }, 120_000);
});

describe('the deliveries', () => {
  it('are refused unsigned, as every delivery is', async () => {
    const res = await w.deliver('check_run', runPayload(), {
      signature: 'sha256=' + '0'.repeat(64),
    });
    expect(res.status).toBe(401);
    const bad = await w.deliver('pull_request_review', reviewPayload(), { signature: null });
    expect(bad.status).toBe(401);
  });

  it('an unreadable one, or an event the App does not hear, is accepted and ignored', async () => {
    expect(await run({ name: '' })).toEqual({ delivered: 0 });
    expect(await review({ state: 'pending' })).toEqual({ delivered: 0 });
    const other = await w.deliver('deployment_status', { installation: { id: 7 } });
    expect(other.status).toBe(202);
  });

  it('reach only a plan that chose the repository, and a stale key is disowned', async () => {
    await w.kv.kv.put('repo:12:A', '1');
    expect(await run({ repoId: 12 })).toEqual({ delivered: 0 });
    expect(w.kv.keys()).not.toContain('repo:12:A');
    await w.kv.kv.put('repo:12:A', '1');
    expect(await review({ repoId: 12 })).toEqual({ delivered: 0 });
    expect(w.kv.keys()).not.toContain('repo:12:A');
  });

  it('go with the repository, and with the connection', async () => {
    await linked();
    await pr();
    await run();
    await review();
    const db = w.planEnv('A').PLAN_DB;
    const count = async (table: string) =>
      (await db.prepare(`SELECT count(*) AS n FROM ${table}`).first<{ n: number }>())!.n;
    expect(await count('github_check_runs')).toBe(1);
    expect(await count('github_pull_reviews')).toBe(1);
    expect((await w.as('owner', 'DELETE', '/github')).status).toBe(204);
    expect(await count('github_check_runs')).toBe(0);
    expect(await count('github_pull_reviews')).toBe(0);
  });

  it('go with a repository removed from the installation', async () => {
    await linked();
    await pr();
    await run();
    await review();
    const res = await w.deliver('installation_repositories', {
      action: 'removed',
      installation: { id: 7 },
      repositories_removed: [{ id: 11 }],
    });
    expect(res.status).toBe(202);
    const db = w.planEnv('A').PLAN_DB;
    expect(
      (await db.prepare('SELECT count(*) AS n FROM github_check_runs').first<{ n: number }>())!.n,
    ).toBe(0);
    expect(
      (await db.prepare('SELECT count(*) AS n FROM github_pull_reviews').first<{ n: number }>())!.n,
    ).toBe(0);
  });
});
