// What a deploy and a CI run plan (ci-plan.mjs), run over a small repository with a stand-in
// for turbo that names a workspace changed when one of its files is.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const PLAN = fileURLToPath(new URL('./ci-plan.mjs', import.meta.url));
const TURBO = `
const { execFileSync } = require('node:child_process');
const { TURBO_SCM_BASE: base, TURBO_SCM_HEAD: head } = process.env;
const items = ['media', 'drive'].map((a) => ({ name: '@liveworkspace/' + a, path: 'liveworkspace/apps/' + a }));
for (const a of ['editor', 'marketing']) items.push({ name: '@livediagram/' + a, path: 'livediagram/apps/' + a });
const files = process.argv.includes('--affected')
  ? execFileSync('git', ['diff', '--name-only', base + '...' + head], { encoding: 'utf8' }).split('\\n')
  : null;
const hit = items.filter((p) => !files || files.some((f) => f.startsWith(p.path + '/')));
console.log(JSON.stringify({ packages: { items: hit } }));
`;

function repo(t) {
  const dir = mkdtempSync(join(tmpdir(), 'ci-plan-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const git = (...args) => execFileSync('git', args, { cwd: dir, encoding: 'utf8' }).trim();
  const write = (path, text) => {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), text);
  };
  git('init', '-q', '-b', 'main');
  writeFileSync(join(dir, '.git/turbo.cjs'), TURBO);
  for (const app of ['media', 'drive']) {
    write(`liveworkspace/apps/${app}/wrangler.toml`, `name = "${app}"\n`);
    write(`liveworkspace/apps/${app}/index.ts`, 'one\n');
  }
  const commit = (message) => {
    git('add', '-A');
    git('-c', 'user.name=t', '-c', 'user.email=t@example.com', 'commit', '-q', '-m', message);
    return git('rev-parse', 'HEAD');
  };
  const whole = (env) => {
    const out = execFileSync(process.execPath, [PLAN], {
      cwd: dir,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      env: {
        ...process.env,
        GITHUB_OUTPUT: '',
        PLAN_MODE: 'deploy',
        TURBO_CMD: `${process.execPath} ${join(dir, '.git/turbo.cjs')}`,
        ...env,
      },
    });
    return JSON.parse(out);
  };
  const plan = (env) =>
    whole(env)
      .deploys.map((d) => d.name)
      .sort();
  return { dir, write, commit, plan, whole };
}

test('a revert after a deploy that failed halfway ships the Workers that deploy reached', (t) => {
  const { write, commit, plan } = repo(t);
  const recorded = commit('a');
  write('liveworkspace/apps/media/index.ts', 'two\n');
  const failed = commit('b');
  write('liveworkspace/apps/media/index.ts', 'one\n');
  const revert = commit('revert b');
  // Against the record alone nothing changed, though media may still run the failed commit.
  assert.deepEqual(plan({ BASE: recorded, HEAD: revert }), []);
  assert.deepEqual(plan({ BASE: recorded, ALSO_FROM: failed, HEAD: revert }), [
    '@liveworkspace/media',
  ]);
});

test('what changed since the record and since each attempt ships once', (t) => {
  const { write, commit, plan } = repo(t);
  const recorded = commit('a');
  write('liveworkspace/apps/media/index.ts', 'two\n');
  const failed = commit('b');
  write('liveworkspace/apps/drive/index.ts', 'two\n');
  const head = commit('c');
  assert.deepEqual(plan({ BASE: recorded, ALSO_FROM: `${failed} ${failed}`, HEAD: head }), [
    '@liveworkspace/drive',
    '@liveworkspace/media',
  ]);
  assert.deepEqual(plan({ BASE: head, ALSO_FROM: '', HEAD: head }), []);
});

test('a shared file moved away still reaches every Worker', (t) => {
  const { dir, write, commit, plan } = repo(t);
  write('tsconfig.base.json', `{ "compilerOptions": { "strict": true, "target": "es2024" } }\n`);
  const base = commit('a');
  renameSync(join(dir, 'tsconfig.base.json'), join(dir, 'liveworkspace/apps/drive/tsconfig.json'));
  const head = commit('move');
  assert.deepEqual(plan({ BASE: base, HEAD: head }), [
    '@liveworkspace/drive',
    '@liveworkspace/media',
  ]);
});

test('deploy.yml plans from the attempts and notes its own before any tier', () => {
  const yml = readFileSync(new URL('../workflows/deploy.yml', import.meta.url), 'utf8');
  assert.match(yml, /ALSO_FROM: \$\{\{ steps\.base\.outputs\.also \}\}/);
  const noted = yml.indexOf('deploy-record.mjs" attempt');
  assert.ok(noted > yml.indexOf('service-keys.mjs" top-up'));
  assert.ok(noted < yml.indexOf('\n  tier0:'));
});

test('an editor whose tests read the change runs its suite, never its E2E or build', (t) => {
  const { write, commit, whole } = repo(t);
  write(
    'turbo.json',
    JSON.stringify({
      tasks: {
        '@livediagram/editor#test:coverage': {
          inputs: ['$TURBO_ROOT$/livediagram/apps/marketing/**'],
        },
      },
    }),
  );
  write('livediagram/apps/marketing/x.ts', 'one\n');
  write('livediagram/apps/editor/x.ts', 'one\n');
  const base = commit('one');
  write('livediagram/apps/marketing/x.ts', 'two\n');
  const read = commit('two');
  const plan = whole({ PLAN_MODE: '', BASE: base, HEAD: read });
  assert.equal(plan.editors.length, 3);
  assert.deepEqual(plan.e2e, []);
  assert.deepEqual(plan.sites, ['livediagram']);
  assert.equal(plan.groups[0].build, '--filter=@livediagram/marketing');
  write('livediagram/apps/editor/x.ts', 'two\n');
  const changed = whole({ PLAN_MODE: '', BASE: read, HEAD: commit('three') });
  assert.equal(changed.editors.length, 3);
  assert.deepEqual(changed.e2e, ['livediagram']);
});

test("the platform's plain suites and its coverage are two Tests jobs, and every other group's are one", (t) => {
  const { write, commit, whole } = repo(t);
  const scripts = (path, names) =>
    write(
      `${path}/package.json`,
      JSON.stringify({ scripts: Object.fromEntries(names.map((name) => [name, 'vitest'])) }),
    );
  write('turbo.json', JSON.stringify({ tasks: {} }));
  // A workspace with both scripts runs only its coverage.
  scripts('liveworkspace/apps/media', ['test', 'test:coverage']);
  scripts('liveworkspace/apps/drive', ['test']);
  scripts('livediagram/apps/marketing', ['test', 'test:coverage']);
  let last = commit('one');
  const testsAfter = (...paths) => {
    for (const path of paths) write(`${path}/x.ts`, `${last}\n`);
    const base = last;
    last = commit('next');
    return whole({ PLAN_MODE: '', BASE: base, HEAD: last }).tests;
  };
  const plain = {
    name: 'platform',
    group: 'platform',
    plain: '--filter=@liveworkspace/drive',
    coverage: '',
  };
  const coverage = {
    name: 'platform-coverage',
    group: 'platform',
    plain: '',
    coverage: '--filter=@liveworkspace/media',
  };
  const livediagram = {
    name: 'livediagram',
    group: 'livediagram',
    plain: '',
    coverage: '--filter=@livediagram/marketing',
  };
  assert.deepEqual(whole({ PLAN_MODE: '', BASE: '', HEAD: last }).tests, [
    livediagram,
    plain,
    coverage,
  ]);
  // One kind reached is one job, never an empty second.
  assert.deepEqual(testsAfter('liveworkspace/apps/drive'), [plain]);
  assert.deepEqual(testsAfter('liveworkspace/apps/media'), [coverage]);
  assert.deepEqual(testsAfter('livediagram/apps/marketing'), [livediagram]);
  // Neither kind, no job.
  scripts('liveworkspace/apps/drive', ['build']);
  assert.deepEqual(testsAfter(), []);
});

test("ci.yml's Tests jobs take the split plan, each with its own name and cache", () => {
  const yml = readFileSync(new URL('../workflows/ci.yml', import.meta.url), 'utf8');
  const job = yml.slice(yml.indexOf('\n  tests:\n'), yml.indexOf('\n  editor-tests:\n'));
  assert.match(job, /include: \$\{\{ fromJSON\(needs\.plan\.outputs\.tests\) \}\}/);
  assert.match(job, /name: Tests \(\$\{\{ matrix\.name \}\}\)/);
  assert.match(job, /name: tests-\$\{\{ matrix\.name \}\}/);
  // The Codecov flag and the coverage report's artifact keep the group's own name.
  assert.match(job, /flags: \$\{\{ matrix\.group \}\}/);
  assert.match(job, /name: coverage-\$\{\{ matrix\.group \}\}-tests/);
});

// A binding to a Worker that was never deployed fails the deploy of the Worker that holds it (docs/ci.md), so a held
// product can't be one the one MCP calls.
test('no product the one MCP binds is held', () => {
  const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
  const bound = [
    ...read('liveworkspace/apps/mcp/wrangler.toml').matchAll(/service = "([a-z]+)-api"/g),
  ].map((m) => m[1]);
  assert.ok(bound.includes('livepeople'));
  const held = read('.github/scripts/ci-plan.mjs')
    .split(/\n {2}\{\n/)
    .filter((group) => group.includes('held: true,'))
    .map((group) => /group: '([a-z]+)'/.exec(group)?.[1]);
  assert.deepEqual(
    held.filter((name) => bound.includes(name)),
    [],
  );
});
