// Notices extension changes merged to main that no release has sent to the Chrome Web Store yet
// (liveworkspace/docs/specs/024-extension/extension.md "Releases", "Waiting changes are noticed").
// Extension Unshipped (extension-unshipped.yml) runs it each morning and after every Extension Release.
//
//   node .github/scripts/extension-unshipped.mjs [--dry-run]
//
// It finds the last Extension Release run that sent something (a successful run whose job is not the dry run), lists
// the commits on main since the commit that run was built from that change what the extension ships, and keeps one
// issue open while there are any, closing it once there are none. It reads GITHUB_TOKEN and GITHUB_REPOSITORY and calls
// the REST API with plain fetch, so it needs no dependency. With --dry-run, or without a token, it only prints.

import { execFileSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const API = 'https://api.github.com';
export const RELEASE_WORKFLOW = 'extension-release.yml';
export const ISSUE_TITLE = 'Extension changes waiting for a release';
const DRY_RUN_JOB = 'Dry run';
const APP = 'liveworkspace/apps/extension/';
// The pages' side of "Talking to the sites": a change here changes what the extension answers.
const CONTRACT = 'packages/sites/src/extension.ts';
// Files in the app that never reach the zip: tests, their setup, and test and lint config.
const NOT_SHIPPED = [
  /\.test\.[cm]?[jt]sx?$/,
  /^src\/test\//,
  /^(vitest|oxlint)\.config\.[cm]?[jt]s$/,
  /\.md$/,
];

/** Whether a changed path changes what the extension ships. */
export function isShipped(path) {
  if (path === CONTRACT) return true;
  if (!path.startsWith(APP)) return false;
  const rest = path.slice(APP.length);
  return !NOT_SHIPPED.some((pattern) => pattern.test(rest));
}

/**
 * The commits of a `git log --name-only --format=%x00%H%x09%cI%x09%s` output that touch a shipped file, newest first.
 * @param {string} log
 */
export function readLog(log) {
  return log
    .split('\0')
    .filter(Boolean)
    .map((entry) => {
      const [head, ...files] = entry.split('\n');
      const [sha, date, ...subject] = head.split('\t');
      return { sha, date, subject: subject.join('\t'), files: files.filter(Boolean) };
    })
    .filter((c) => c.files.some(isShipped))
    .map(({ sha, date, subject }) => ({ sha, date, subject }));
}

/**
 * The last release that sent something: the newest successful run (runs come newest first) whose jobs include one not
 * named "Dry run" that succeeded. `jobsOf(run)` gives a run's jobs.
 */
export async function lastRelease(runs, jobsOf) {
  for (const run of runs) {
    if (run.conclusion !== 'success') continue;
    const jobs = await jobsOf(run);
    if (jobs.some((j) => j.name !== DRY_RUN_JOB && j.conclusion === 'success'))
      return { sha: run.head_sha, at: run.created_at, url: run.html_url };
  }
  return null;
}

const day = (iso) => iso.slice(0, 10);

/** The issue's body: each waiting commit, the release it is measured from, and how to send one. */
export function issueBody({ repo, release, commits }) {
  const lines = commits.map(
    (c) =>
      `- [\`${c.sha.slice(0, 10)}\`](https://github.com/${repo}/commit/${c.sha}) ${c.subject} (${day(c.date)})`,
  );
  return [
    `${commits.length === 1 ? 'One change' : `${commits.length} changes`} to the browser extension merged to \`main\` ` +
      `since the [last release](${release.url}) (${day(release.at)}, built from \`${release.sha.slice(0, 10)}\`) ` +
      'have not been sent to the Chrome Web Store, so no browser has them yet:',
    '',
    ...lines,
    '',
    'To send them: Actions, **Extension Release**, Run workflow, **Submit for review** ' +
      '(liveworkspace/docs/specs/024-extension/extension.md "Releases"). While a version waits in review the run ' +
      'stops and says so; this issue closes by itself once a release has carried them.',
    '',
    'Kept by Extension Unshipped (`.github/workflows/extension-unshipped.yml`).',
  ].join('\n');
}

/**
 * What to do with the one issue: `open` (make it), `edit` (its body changed), `close`, or nothing.
 * @param {{ waiting: number, issue: { body: string } | null, body: string }} state
 */
export function plan({ waiting, issue, body }) {
  if (waiting === 0) return issue ? 'close' : 'none';
  if (!issue) return 'open';
  return issue.body === body ? 'none' : 'edit';
}

function report(line) {
  console.log(line);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${line}\n`);
}

function github(token, fetcher = fetch) {
  const headers = {
    accept: 'application/vnd.github+json',
    'x-github-api-version': '2022-11-28',
    ...(token ? { authorization: `Bearer ${token}` } : {}),
  };
  return async (path, init = {}) => {
    const res = await fetcher(`${API}${path}`, {
      ...init,
      headers: { ...headers, ...(init.body ? { 'content-type': 'application/json' } : {}) },
    });
    const text = await res.text();
    if (!res.ok)
      throw new Error(
        `${init.method ?? 'GET'} ${path} failed: ${res.status} ${text.slice(0, 300)}`,
      );
    return text ? JSON.parse(text) : {};
  };
}

const git = (...args) =>
  execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 << 20 });

/** The shipped commits on `ref` since `sha` (from where `sha` meets it, should it be on another branch). */
export function waitingSince(sha, ref = 'HEAD', run = git) {
  const base = run('merge-base', sha, ref).trim();
  return readLog(
    run(
      'log',
      '--name-only',
      '--format=%x00%H%x09%cI%x09%s',
      `${base}..${ref}`,
      '--',
      APP,
      CONTRACT,
    ),
  );
}

export async function main(argv, { env = process.env, fetcher = fetch, run = git } = {}) {
  const repo = env.GITHUB_REPOSITORY;
  if (!repo) throw new Error('GITHUB_REPOSITORY is not set (owner/name)');
  const dryRun = argv.includes('--dry-run') || !env.GITHUB_TOKEN;
  const api = github(env.GITHUB_TOKEN, fetcher);

  const { workflow_runs: runs = [] } = await api(
    `/repos/${repo}/actions/workflows/${RELEASE_WORKFLOW}/runs?status=success&per_page=30`,
  );
  const release = await lastRelease(
    runs,
    async (r) => (await api(`/repos/${repo}/actions/runs/${r.id}/jobs`)).jobs ?? [],
  );
  if (!release) {
    report('No Extension Release has sent anything yet: nothing to measure from.');
    return 'none';
  }
  const commits = waitingSince(release.sha, 'HEAD', run);
  report(
    commits.length
      ? `**${commits.length}** extension change${commits.length === 1 ? '' : 's'} waiting since the release of ${day(release.at)} (${release.sha.slice(0, 10)}).`
      : `Every extension change is in the release of ${day(release.at)} (${release.sha.slice(0, 10)}).`,
  );
  for (const c of commits) report(`- ${c.sha.slice(0, 10)} ${c.subject}`);

  const open = await api(`/repos/${repo}/issues?state=open&per_page=100`);
  const issue = open.find((i) => i.title === ISSUE_TITLE && !i.pull_request) ?? null;
  const body = issueBody({ repo, release, commits });
  const action = plan({ waiting: commits.length, issue, body });
  if (dryRun) {
    report(
      `Dry run: would ${action === 'none' ? 'leave the issue as it is' : `${action} the issue`}.`,
    );
    return action;
  }
  if (action === 'open')
    await api(`/repos/${repo}/issues`, {
      method: 'POST',
      body: JSON.stringify({ title: ISSUE_TITLE, body }),
    });
  if (action === 'edit')
    await api(`/repos/${repo}/issues/${issue.number}`, {
      method: 'PATCH',
      body: JSON.stringify({ body }),
    });
  if (action === 'close') {
    await api(`/repos/${repo}/issues/${issue.number}/comments`, {
      method: 'POST',
      body: JSON.stringify({
        body: `Every change is in the [release of ${day(release.at)}](${release.url}).`,
      }),
    });
    await api(`/repos/${repo}/issues/${issue.number}`, {
      method: 'PATCH',
      body: JSON.stringify({ state: 'closed', state_reason: 'completed' }),
    });
  }
  if (action !== 'none')
    report(`Issue: ${action === 'open' ? 'opened' : action === 'edit' ? 'updated' : 'closed'}.`);
  return action;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main(process.argv.slice(2)).catch((err) => {
    console.error(`::error::${err.message}`);
    process.exit(1);
  });
}
