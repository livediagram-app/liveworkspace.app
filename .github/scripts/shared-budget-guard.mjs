// Shared suites' speed budgets (docs/ci.md "Speed budgets"). A coverage run leaves every CPU budget to the plain
// rerun (`vitest-budgets`), which follows each test file's imports to the suites it calls. This fails when a budget
// in a shared suite would still be held by no run in CI: no test file's imports lead to the suite, or a workspace
// that calls it has a `test:coverage` without `vitest-budgets`.
//
//   node .github/scripts/shared-budget-guard.mjs
//
// Repo-wide, about 3 s: it reads the imports of every test, each file once.

import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BUDGET_IMPORT, budgetImports } from '../../packages/vitest-config/budget-imports.js';
import { budgetPicks } from '../../packages/vitest-config/budgets.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const TEST_FILE = /\.(test|spec)\.(m?[jt]sx?)$/;
/** Files that name the helpers without holding a budget: a config, this guard and the helpers' own package. */
const NO_BUDGET = /(^|\/)vitest\.config\.|^\.github\/|^packages\/vitest-config\//;

/**
 * The shared suites whose speed budgets CI would never hold, each as a line saying why.
 * @param {string[]} suites the files, test files aside, that import the CPU-time helpers
 * @param {{ dir: string, script?: string, picks: { file: string, budgets: string[] }[] }[]} workspaces
 *   `script`: its `test:coverage`; without one CI runs its plain `test`, which holds every budget as it is
 * @returns {string[]}
 */
export function unheldSuites(suites, workspaces) {
  const found = [];
  const called = new Set();
  for (const { dir, script, picks } of workspaces) {
    const held = script === undefined || script.includes('vitest-budgets');
    for (const { file, budgets } of picks)
      for (const suite of budgets.filter((budget) => suites.includes(budget))) {
        called.add(suite);
        if (!held)
          found.push(
            `${suite}: called by ${dir}/${file}, with no vitest-budgets in its test:coverage`,
          );
      }
  }
  for (const suite of suites)
    if (!called.has(suite)) found.push(`${suite}: no test file's imports lead to it`);
  return found;
}

function main() {
  const git = (...args) =>
    execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' }).split('\n').filter(Boolean);
  const imports = budgetImports();
  const suites = git('grep', '-l', BUDGET_IMPORT, '--', '*.ts', '*.tsx', '*.js', '*.mjs').filter(
    (file) =>
      !TEST_FILE.test(file) && !NO_BUDGET.test(file) && imports.holds(path.join(ROOT, file)),
  );
  const workspaces = [];
  for (const manifest of git('ls-files', '*/package.json')) {
    const dir = path.dirname(manifest);
    const { scripts } = JSON.parse(readFileSync(path.join(ROOT, manifest), 'utf8'));
    // A product's own root (`livediagram/`) only calls its workspaces' scripts.
    if (!scripts?.test || !dir.includes('/')) continue;
    // A worktree with only some packages installed can't follow the others' imports. CI installs them all.
    if (!existsSync(path.join(ROOT, dir, 'node_modules'))) {
      console.log(`[shared-budget-guard] not checked: ${dir} is not installed`);
      return;
    }
    const picks = budgetPicks(path.join(ROOT, dir), imports).map(({ file, budgets }) => ({
      file,
      budgets: budgets.map((budget) => path.relative(ROOT, budget)),
    }));
    workspaces.push({ dir, script: scripts['test:coverage'], picks });
  }
  const found = unheldSuites(suites, workspaces);
  if (found.length === 0) {
    console.log(
      `[shared-budget-guard] ${suites.length} shared suite(s) with speed budgets, all held`,
    );
    return;
  }
  console.error(
    '[shared-budget-guard] CI holds no speed budget in these shared suites (docs/ci.md "Speed budgets"). Import\n' +
      "the suite by a plain path, and run `vitest run --coverage && vitest-budgets` as the workspace's test:coverage:",
  );
  for (const line of found) console.error(`  ${line}`);
  process.exitCode = 1;
}

if (import.meta.url === `file://${process.argv[1]}`) main();
