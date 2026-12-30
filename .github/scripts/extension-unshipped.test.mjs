import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ISSUE_TITLE,
  isShipped,
  issueBody,
  lastRelease,
  main,
  plan,
  readLog,
  waitingSince,
} from './extension-unshipped.mjs';

const REPO = 'owner/repo';
const RELEASED = 'a'.repeat(40);
const CHANGE = 'b'.repeat(40);

test('counts what the extension ships, never its tests or their config', () => {
  for (const path of [
    'liveworkspace/apps/extension/src/background/external.ts',
    'liveworkspace/apps/extension/src/newtab/AskBox.tsx',
    'liveworkspace/apps/extension/package.json',
    'liveworkspace/apps/extension/public/icons/icon-16.png',
    'liveworkspace/apps/extension/scripts/build.mjs',
    'packages/sites/src/extension.ts',
  ])
    assert.equal(isShipped(path), true, path);
  for (const path of [
    'liveworkspace/apps/extension/src/background/external.test.ts',
    'liveworkspace/apps/extension/src/newtab/NewTab.test.tsx',
    'liveworkspace/apps/extension/scripts/zip.test.mjs',
    'liveworkspace/apps/extension/src/test/setup.ts',
    'liveworkspace/apps/extension/vitest.config.ts',
    'liveworkspace/apps/extension/oxlint.config.ts',
    'liveworkspace/apps/extension/README.md',
    'packages/sites/src/extension.test.ts',
    'liveworkspace/apps/site/app/extension/page.tsx',
  ])
    assert.equal(isShipped(path), false, path);
});

const log = (...commits) =>
  commits
    .map(
      ([sha, subject, ...files]) =>
        `\0${sha}\t2026-12-29T21:00:00Z\t${subject}\n\n${files.join('\n')}\n`,
    )
    .join('');

test('keeps the commits that touch a shipped file, with their subject whole', () => {
  const out = readLog(
    log(
      [CHANGE, 'Fix the new tab\t(#1)', 'liveworkspace/apps/extension/src/newtab/AskBox.tsx'],
      ['c'.repeat(40), 'Only tests', 'liveworkspace/apps/extension/src/newtab/NewTab.test.tsx'],
    ),
  );
  assert.deepEqual(out, [
    { sha: CHANGE, date: '2026-12-29T21:00:00Z', subject: 'Fix the new tab\t(#1)' },
  ]);
  assert.deepEqual(readLog(''), []);
});

const run = (over) => ({
  id: 1,
  conclusion: 'success',
  head_sha: RELEASED,
  created_at: '2026-12-29T22:14:13Z',
  html_url: 'https://github.com/owner/repo/actions/runs/1',
  ...over,
});

test('measures from the newest run that sent something, passing over dry runs and failures', async () => {
  const jobs = {
    1: [{ name: 'Dry run', conclusion: 'success' }],
    2: [{ name: 'Submit for review', conclusion: 'success' }],
    3: [{ name: 'Stage for review', conclusion: 'success' }],
  };
  const asked = [];
  const jobsOf = async (r) => (asked.push(r.id), jobs[r.id] ?? []);
  const found = await lastRelease(
    [
      run({ id: 9, conclusion: 'failure' }),
      run({ id: 1 }),
      run({ id: 2, head_sha: CHANGE }),
      run({ id: 3 }),
    ],
    jobsOf,
  );
  assert.deepEqual(found, {
    sha: CHANGE,
    at: '2026-12-29T22:14:13Z',
    url: 'https://github.com/owner/repo/actions/runs/1',
  });
  assert.deepEqual(asked, [1, 2]);
  assert.equal(await lastRelease([run({ id: 1 })], jobsOf), null);
  // A job that failed sent nothing, even if the run is marked a success.
  assert.equal(
    await lastRelease([run({ id: 4 })], async () => [
      { name: 'Submit for review', conclusion: 'failure' },
    ]),
    null,
  );
});

const release = {
  sha: RELEASED,
  at: '2026-12-29T22:14:13Z',
  url: 'https://github.com/owner/repo/actions/runs/1',
};

test("the issue names each commit, the release and how to send one, and no one's handle", () => {
  const commit = { sha: CHANGE, date: '2026-12-30T08:00:00Z', subject: 'Fix the new tab (#1)' };
  const one = issueBody({ repo: REPO, release, commits: [commit] });
  assert.match(one, /^One change to the browser extension/);
  assert.match(
    one,
    /\[`bbbbbbbbbb`\]\(https:\/\/github\.com\/owner\/repo\/commit\/b{40}\) Fix the new tab \(#1\) \(2026-12-30\)/,
  );
  assert.match(
    one,
    /\[last release\]\(https:\/\/github\.com\/owner\/repo\/actions\/runs\/1\) \(2026-12-29, built from `aaaaaaaaaa`\)/,
  );
  assert.match(one, /\*\*Extension Release\*\*, Run workflow, \*\*Submit for review\*\*/);
  assert.doesNotMatch(one, /@/);
  assert.match(issueBody({ repo: REPO, release, commits: [commit, commit] }), /^2 changes/);
});

test('opens the issue, edits it when the list changed, and closes it once nothing waits', () => {
  assert.equal(plan({ waiting: 1, issue: null, body: 'x' }), 'open');
  assert.equal(plan({ waiting: 1, issue: { body: 'x' }, body: 'x' }), 'none');
  assert.equal(plan({ waiting: 2, issue: { body: 'x' }, body: 'y' }), 'edit');
  assert.equal(plan({ waiting: 0, issue: { body: 'x' }, body: 'y' }), 'close');
  assert.equal(plan({ waiting: 0, issue: null, body: 'y' }), 'none');
});

// A git that answers merge-base and log from fixed text, recording what it was asked.
function fakeGit(logText) {
  const calls = [];
  const git = (...args) => {
    calls.push(args);
    return args[0] === 'merge-base' ? `${RELEASED}\n` : logText;
  };
  return { git, calls };
}

test('logs from where the released commit meets main, over the shipped paths only', () => {
  const { git, calls } = fakeGit(log([CHANGE, 'Fix', 'liveworkspace/apps/extension/src/a.ts']));
  assert.equal(waitingSince('d'.repeat(40), 'origin/main', git).length, 1);
  assert.deepEqual(calls[0], ['merge-base', 'd'.repeat(40), 'origin/main']);
  assert.deepEqual(calls[1].slice(3), [
    `${RELEASED}..origin/main`,
    '--',
    'liveworkspace/apps/extension/',
    'packages/sites/src/extension.ts',
  ]);
});

// A GitHub API answering from a table of `METHOD path` to body, recording every call.
function fakeApi(routes) {
  const calls = [];
  const fetcher = async (url, init = {}) => {
    const key = `${init.method ?? 'GET'} ${url.replace('https://api.github.com', '')}`;
    calls.push({
      key,
      body: init.body ? JSON.parse(init.body) : undefined,
      auth: init.headers.authorization,
    });
    if (!(key in routes)) return new Response('missing', { status: 404 });
    return new Response(routes[key] === null ? '' : JSON.stringify(routes[key]), { status: 200 });
  };
  return { fetcher, calls };
}

const RUNS = `GET /repos/${REPO}/actions/workflows/extension-release.yml/runs?status=success&per_page=30`;
const JOBS = `GET /repos/${REPO}/actions/runs/1/jobs`;
const ISSUES = `GET /repos/${REPO}/issues?state=open&per_page=100`;
const base = (issues = []) => ({
  [RUNS]: { workflow_runs: [run()] },
  [JOBS]: { jobs: [{ name: 'Submit for review', conclusion: 'success' }] },
  [ISSUES]: issues,
});
const env = (over = {}) => ({ GITHUB_REPOSITORY: REPO, GITHUB_TOKEN: 'token', ...over });
const waiting = () =>
  fakeGit(log([CHANGE, 'Fix the new tab (#1)', 'liveworkspace/apps/extension/src/a.ts'])).git;
const caughtUp = () => fakeGit('').git;

test('opens the issue when a change waits', async () => {
  const { fetcher, calls } = fakeApi({ ...base(), [`POST /repos/${REPO}/issues`]: { number: 5 } });
  assert.equal(await main([], { env: env(), fetcher, run: waiting() }), 'open');
  const made = calls.at(-1);
  assert.equal(made.key, `POST /repos/${REPO}/issues`);
  assert.equal(made.body.title, ISSUE_TITLE);
  assert.match(made.body.body, /Fix the new tab \(#1\)/);
  assert.equal(made.auth, 'Bearer token');
});

test('edits the open issue when its list changed, and leaves it when not', async () => {
  const stale = { number: 5, title: ISSUE_TITLE, body: 'old' };
  const edit = fakeApi({
    ...base([{ number: 4, title: 'Other', body: '' }, stale]),
    [`PATCH /repos/${REPO}/issues/5`]: {},
  });
  assert.equal(await main([], { env: env(), fetcher: edit.fetcher, run: waiting() }), 'edit');
  assert.match(edit.calls.at(-1).body.body, /Fix the new tab/);

  const body = issueBody({
    repo: REPO,
    release: { sha: RELEASED, at: run().created_at, url: run().html_url },
    commits: readLog(
      log([CHANGE, 'Fix the new tab (#1)', 'liveworkspace/apps/extension/src/a.ts']),
    ),
  });
  const same = fakeApi(base([{ number: 5, title: ISSUE_TITLE, body }]));
  assert.equal(await main([], { env: env(), fetcher: same.fetcher, run: waiting() }), 'none');
  assert.equal(same.calls.at(-1).key, ISSUES);
});

test('closes the issue, with a comment naming the release, once nothing waits', async () => {
  const { fetcher, calls } = fakeApi({
    ...base([{ number: 5, title: ISSUE_TITLE, body: 'old' }]),
    [`POST /repos/${REPO}/issues/5/comments`]: {},
    [`PATCH /repos/${REPO}/issues/5`]: {},
  });
  assert.equal(await main([], { env: env(), fetcher, run: caughtUp() }), 'close');
  assert.match(
    calls.at(-2).body.body,
    /release of 2026-12-29\]\(https:\/\/github\.com\/owner\/repo\/actions\/runs\/1\)/,
  );
  assert.deepEqual(calls.at(-1).body, { state: 'closed', state_reason: 'completed' });
});

test('a pull request with the same title is not the issue', async () => {
  const { fetcher } = fakeApi({
    ...base([{ number: 6, title: ISSUE_TITLE, body: '', pull_request: {} }]),
    [`POST /repos/${REPO}/issues`]: {},
  });
  assert.equal(await main([], { env: env(), fetcher, run: waiting() }), 'open');
});

test('a dry run, or no token, only says what it would do', async () => {
  for (const [argv, over] of [
    [['--dry-run'], {}],
    [[], { GITHUB_TOKEN: '' }],
  ]) {
    const { fetcher, calls } = fakeApi(base());
    assert.equal(await main(argv, { env: env(over), fetcher, run: waiting() }), 'open');
    assert.ok(calls.every((c) => c.key.startsWith('GET ')));
  }
});

test('with no release yet there is nothing to measure from', async () => {
  const { fetcher, calls } = fakeApi({ [RUNS]: { workflow_runs: [] } });
  assert.equal(await main([], { env: env(), fetcher, run: waiting() }), 'none');
  assert.equal(calls.length, 1);
});

test('stops on a missing repository or a failed call', async () => {
  await assert.rejects(main([], { env: {}, fetcher: fakeApi({}).fetcher }), /GITHUB_REPOSITORY/);
  await assert.rejects(
    main([], { env: env(), fetcher: fakeApi({}).fetcher, run: waiting() }),
    /GET .* failed: 404/,
  );
});
