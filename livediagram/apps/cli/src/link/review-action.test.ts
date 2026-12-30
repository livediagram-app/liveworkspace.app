// The GitHub Action's cleanup on close and its sweep of pull requests closed with conflicts (docs/specs/027-repositories/blueprints/link-review.md "The Action"): review.sh
// run against real git, a bare origin holding the previews branch and a checkout beside it.
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { withoutGitRepoEnv } from '@liveworkspace/cli-kit/git-env';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const ACTION = join(import.meta.dirname, '../../github-action');
const HELP = join(
  import.meta.dirname,
  '../../../../../liveworkspace/apps/help/app/developers/repositories/page.mdx',
);
const BRANCH = 'livediagram-previews';

// A git hook (pre-push runs this suite) exports GIT_DIR and friends, which outrank `-C` and would point every call
// below at the pusher's own repository, committing onto their branch.
const gitEnv = withoutGitRepoEnv(process.env);
const git = (cwd: string, ...args: string[]) =>
  execFileSync('git', ['-C', cwd, ...args], { encoding: 'utf8', env: gitEnv }).trim();

let dir: string;
let origin: string;
let checkout: string;

// `gh`, stubbed: what GitHub says of each pull request (a state, or "error" for a failed call), each call logged.
// Every run uses it, so no test reaches GitHub.
let states: Record<string, string>;
function stubGh() {
  const bin = join(dir, 'bin');
  mkdirSync(bin, { recursive: true });
  const answers = Object.entries(states).map(([n, state]) =>
    state === 'error'
      ? `repos/o/r/pulls/${n}) echo '{"message":"closed"}'; exit 1;;`
      : `repos/o/r/pulls/${n}) echo '${n} ${state}';;`,
  );
  writeFileSync(
    join(bin, 'gh'),
    `#!/bin/sh\necho "$2" >>'${join(dir, 'gh.log')}'\ncase "$2" in\n${answers.join('\n')}\n*) exit 1;;\nesac\n`,
    { mode: 0o755 },
  );
  return bin;
}
const asked = () => {
  try {
    return readFileSync(join(dir, 'gh.log'), 'utf8').trim().split('\n');
  } catch {
    return [];
  }
};

// A previews branch holding a folder per pull request, each with one picture.
function seedPreviews(prs: string[]) {
  const seed = join(dir, 'seed');
  git(dir, 'init', '--quiet', '--initial-branch', BRANCH, seed);
  for (const pr of prs) {
    mkdirSync(join(seed, `pr-${pr}`), { recursive: true });
    writeFileSync(join(seed, `pr-${pr}`, 'a.png'), pr);
  }
  git(seed, 'add', '-A');
  git(seed, '-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '--quiet', '-m', 'seed');
  git(seed, 'push', '--quiet', origin, `HEAD:refs/heads/${BRANCH}`);
}

function run(env: Record<string, string>) {
  return spawnSync('bash', [join(ACTION, 'review.sh')], {
    cwd: checkout,
    encoding: 'utf8',
    env: {
      PATH: `${stubGh()}:${process.env.PATH ?? ''}`,
      HOME: dir,
      GIT_CONFIG_GLOBAL: '/dev/null',
      GITHUB_REPOSITORY: 'o/r',
      REVIEW_BASE: 'base',
      REVIEW_HEAD: 'head',
      REVIEW_EVENT_ACTION: 'closed',
      RUNNER_TEMP: dir,
      ...env,
    },
  });
}

const files = () => git(origin, 'ls-tree', '-r', '--name-only', BRANCH).split('\n').filter(Boolean);
const commits = () => Number(git(origin, 'rev-list', '--count', BRANCH));

beforeEach(() => {
  states = {};
  dir = mkdtempSync(join(tmpdir(), 'review-action-'));
  origin = join(dir, 'origin.git');
  git(dir, 'init', '--quiet', '--bare', origin);
  checkout = join(dir, 'checkout');
  git(dir, 'init', '--quiet', checkout);
  git(
    checkout,
    '-c',
    'user.name=t',
    '-c',
    'user.email=t@t',
    'commit',
    '--quiet',
    '--allow-empty',
    '-m',
    'c',
  );
  git(checkout, 'remote', 'add', 'origin', origin);
});

afterEach(() => rmSync(dir, { recursive: true, force: true }));

describe('review.sh on a closed pull request', () => {
  it('removes that pull request folder and no other, in one commit', () => {
    seedPreviews(['1', '12', '123']);
    const result = run({ REVIEW_PR: '12' });
    expect(result.status).toBe(0);
    expect(result.stdout).toContain('Removed the pictures for #12.');
    expect(files()).toEqual(['pr-1/a.png', 'pr-123/a.png']);
    expect(commits()).toBe(2);
    expect(git(origin, 'log', '-1', '--format=%s', BRANCH)).toBe(
      'livediagram: remove pictures for #12',
    );
    expect(git(origin, 'log', '-1', '--format=%an', BRANCH)).toBe('github-actions[bot]');
  });

  it('does not touch pr-1 when pr-12 closes, nor pr-12 when pr-1 closes', () => {
    seedPreviews(['1', '12']);
    expect(run({ REVIEW_PR: '1' }).status).toBe(0);
    expect(files()).toEqual(['pr-12/a.png']);
  });

  it('does nothing when the pull request has no folder', () => {
    seedPreviews(['1']);
    const result = run({ REVIEW_PR: '2' });
    expect(result.status).toBe(0);
    expect(files()).toEqual(['pr-1/a.png']);
    expect(commits()).toBe(1);
  });

  it('does nothing when the previews branch does not exist', () => {
    const result = run({ REVIEW_PR: '2' });
    expect(result.status).toBe(0);
    expect(result.stdout).toContain('No pictures to remove for #2.');
  });

  it('does nothing for a pull request from a fork, whose token is read-only', () => {
    seedPreviews(['3']);
    expect(run({ REVIEW_PR: '3', REVIEW_FORK: 'true' }).status).toBe(0);
    expect(files()).toEqual(['pr-3/a.png']);
  });

  it('refuses a pull request number that is not digits, before anything is removed', () => {
    seedPreviews(['1', '12']);
    for (const bad of ['1/../12', '*', '', '1 2', '../x']) {
      const result = run({ REVIEW_PR: bad });
      expect(result.status).not.toBe(0);
    }
    expect(files()).toEqual(['pr-1/a.png', 'pr-12/a.png']);
  });

  it('fails the step after the attempts when the push is never accepted', () => {
    seedPreviews(['4']);
    // A hook on the origin that always refuses the push.
    writeFileSync(join(origin, 'hooks', 'pre-receive'), '#!/bin/sh\nexit 1\n', { mode: 0o755 });
    const result = run({ REVIEW_PR: '4' });
    expect(result.status).toBe(1);
    expect(result.stdout).toContain('could not remove the pictures');
    expect(files()).toEqual(['pr-4/a.png']);
  });
});

describe('review.sh sweeping pull requests closed with conflicts', () => {
  it('removes the folder a closed pull request left, and never an open one’s, in the same commit', () => {
    seedPreviews(['7', '8', '9']);
    states = { 8: 'closed', 9: 'open' };
    const result = run({ REVIEW_PR: '7' });
    expect(result.status).toBe(0);
    expect(files()).toEqual(['pr-9/a.png']);
    expect(commits()).toBe(2);
    expect(git(origin, 'log', '-1', '--format=%s', BRANCH)).toBe(
      'livediagram: remove pictures for #7, #8 (closed)',
    );
    expect(result.stdout).toContain('Removed the pictures left behind by #8, which is closed.');
    // Its own number needs no asking.
    expect(asked().sort()).toEqual(['repos/o/r/pulls/8', 'repos/o/r/pulls/9']);
  });

  it('sweeps even when the pull request closing has no folder of its own', () => {
    seedPreviews(['8']);
    states = { 8: 'closed' };
    expect(run({ REVIEW_PR: '7' }).status).toBe(0);
    expect(git(origin, 'ls-tree', '-r', '--name-only', BRANCH)).toBe('');
  });

  it('keeps every folder GitHub gives no clear answer for, a failed call that says "closed" included', () => {
    seedPreviews(['1', '2', '3', '4']);
    // 1 fails, 2 is unknown to GitHub, 3 answers nothing it should.
    states = { 1: 'error', 3: 'closed-ish', 4: 'open' };
    expect(run({ REVIEW_PR: '5' }).status).toBe(0);
    expect(files()).toEqual(['pr-1/a.png', 'pr-2/a.png', 'pr-3/a.png', 'pr-4/a.png']);
    expect(commits()).toBe(1);
  });

  it('never asks about or removes a folder that is not a pull request’s', () => {
    seedPreviews(['8', 'x', '08', '8-old']);
    states = { 8: 'closed', '08': 'closed' };
    expect(run({ REVIEW_PR: '7' }).status).toBe(0);
    expect(asked()).toEqual(['repos/o/r/pulls/8']);
    expect(files().sort()).toEqual(['pr-08/a.png', 'pr-8-old/a.png', 'pr-x/a.png']);
  });

  it('asks about at most 20 a run, and reaches the rest on later runs', () => {
    const prs = Array.from({ length: 25 }, (_, i) => String(100 + i));
    seedPreviews(prs);
    states = Object.fromEntries(prs.map((n) => [n, 'open']));
    expect(run({ REVIEW_PR: '7', GITHUB_RUN_NUMBER: '0' }).status).toBe(0);
    expect(asked()).toHaveLength(20);
    expect(run({ REVIEW_PR: '7', GITHUB_RUN_NUMBER: '1' }).status).toBe(0);
    expect(asked()).toHaveLength(40);
    expect(new Set(asked()).size).toBe(25);
    expect(files()).toHaveLength(25);
  });
});

describe('the Action’s CLI version', () => {
  it('is a range that takes the published patches of the CLI in this repository', () => {
    const { version } = JSON.parse(
      readFileSync(
        join(import.meta.dirname, '../../../../../liveworkspace/apps/cli/package.json'),
        'utf8',
      ),
    ) as { version: string };
    expect(readFileSync(join(ACTION, 'action.yml'), 'utf8')).toContain(`default: '^${version}'`);
    expect(readFileSync(join(ACTION, 'review.sh'), 'utf8')).toContain(
      `REVIEW_CLI_VERSION:-^${version}`,
    );
  });
});

describe('the example workflow', () => {
  it('is the workflow the help article shows, and lists closed so the cleanup runs', () => {
    const example = readFileSync(join(ACTION, 'workflow.example.yml'), 'utf8');
    const article = readFileSync(HELP, 'utf8');
    const shown = /```yaml\n# \.github\/workflows\/diagram-changes\.yml\n([\s\S]*?)```/.exec(
      article,
    )?.[1];
    const body = example.slice(example.indexOf('name: Diagram changes'));
    expect(shown?.trim()).toBe(body.trim());
    expect(body).toContain('closed');
  });
});
