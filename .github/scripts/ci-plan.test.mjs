// What a deploy plans (ci-plan.mjs, PLAN_MODE=deploy), run over a small repository with a stand-in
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
