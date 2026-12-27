// What can run beside a secret (docs/ci.md): read from the workflows as they are.
import assert from 'node:assert/strict';
import { globSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

const root = fileURLToPath(new URL('../../', import.meta.url));
const files = [
  ...globSync('.github/workflows/*.yml', { cwd: root }),
  ...globSync('.github/actions/*/action.yml', { cwd: root }),
].map((path) => ({ path, lines: readFileSync(`${root}${path}`, 'utf8').split('\n') }));

const indentOf = (line) => line.length - line.trimStart().length;
const isCode = (line) => line.trim() !== '' && !line.trim().startsWith('#');

/** Every `env:` block with its indentation and lines. A step's is at 8; a job's at 4 and a workflow's at 0. */
function envBlocks(lines) {
  return lines.flatMap((line, at) => {
    if (!/^\s*env:\s*$/.test(line)) return [];
    const rest = lines.slice(at + 1);
    const end = rest.findIndex((l) => isCode(l) && indentOf(l) <= indentOf(line));
    return [{ indent: indentOf(line), body: end === -1 ? rest : rest.slice(0, end) }];
  });
}

/** The text of every `run:` block. */
function runBlocks(lines) {
  return lines.flatMap((line, at) => {
    if (!/^\s*(- )?run:/.test(line)) return [];
    const rest = lines.slice(at + 1);
    const end = rest.findIndex((l) => isCode(l) && indentOf(l) <= indentOf(line));
    return [[line, ...(end === -1 ? rest : rest.slice(0, end))].join('\n')];
  });
}

test('there are workflows to read', () => {
  assert.ok(files.length > 10);
  assert.ok(files.some((f) => envBlocks(f.lines).some((b) => b.indent < 8)));
});

test('a secret is given to a step, never to a whole job or workflow', () => {
  for (const { path, lines } of files)
    for (const block of envBlocks(lines))
      if (block.indent < 8)
        assert.doesNotMatch(block.body.join('\n'), /secrets\.|outputs\.\w*token/i, path);
});

test('no token is handed to every later step through GITHUB_ENV', () => {
  for (const { path, lines } of files)
    for (const run of runBlocks(lines))
      if (run.includes('GITHUB_ENV')) assert.doesNotMatch(run, /token|secret/i, path);
});

test('an action from outside GitHub is pinned to a commit', () => {
  const loose = files.flatMap(({ path, lines }) =>
    lines
      .map((line) => /^\s*(?:- )?uses:\s*(\S+)/.exec(line)?.[1])
      .filter((uses) => uses && !/^(\.\/|docker:|actions\/|github\/)/.test(uses))
      .filter((uses) => !/@[0-9a-f]{40}$/.test(uses))
      .map((uses) => `${path}: ${uses}`),
  );
  assert.deepEqual(loose, []);
});

test('npm installs a tool without the deploy token or install scripts', () => {
  const installs = files.flatMap(({ lines }) =>
    lines.filter((line) => /\bnpm install --?\S*.*wrangler/.test(line)),
  );
  assert.equal(installs.length, 2);
  for (const line of installs) {
    assert.match(line, /env -u CLOUDFLARE_API_TOKEN npm install/);
    assert.match(line, /--ignore-scripts/);
  }
});

test('only the listed packages may run install scripts', () => {
  const { pnpm } = JSON.parse(readFileSync(`${root}package.json`, 'utf8'));
  assert.deepEqual(pnpm.onlyBuiltDependencies, ['esbuild', 'workerd']);
});

/** Each job's lines: a key at 2 under `jobs:`, to the next. */
function jobsOf(lines) {
  const from = lines.findIndex((line) => /^jobs:/.test(line));
  const jobs = [];
  for (const line of from === -1 ? [] : lines.slice(from + 1)) {
    if (/^ {2}[\w-]+:\s*$/.test(line)) jobs.push([]);
    jobs.at(-1)?.push(line);
  }
  return jobs.map((job) => job.filter(isCode).join('\n'));
}

test('a job that uses the deploy token names the environment that holds it', () => {
  const holders = files.flatMap(({ path, lines }) =>
    jobsOf(lines)
      // A job that calls another workflow only hands the name on: the job it calls names the environment.
      .filter((job) => job.includes('secrets.CLOUDFLARE_API_TOKEN') && !/^ {4}uses:/m.test(job))
      .map((job) => ({ path, job })),
  );
  assert.equal(holders.length, 3);
  for (const { path, job } of holders) assert.match(job, /^ {4}environment:\n {6}name: \S/m, path);
});

test('production ships only what is on main', () => {
  const { lines } = files.find((f) => f.path.endsWith('/deploy-production.yml'));
  const run = runBlocks(lines).find((r) => r.includes('GITHUB_OUTPUT'));
  const guard = run.indexOf('merge-base --is-ancestor "${ref}" refs/remotes/origin/main');
  assert.ok(guard > 0 && guard < run.indexOf('>> "${GITHUB_OUTPUT}"'));
});
