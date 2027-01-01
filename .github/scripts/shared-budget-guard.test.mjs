import { test } from 'node:test';
import assert from 'node:assert/strict';
import { unheldSuites } from './shared-budget-guard.mjs';

const SUITE = 'packages/core/src/testing/speed-suite.ts';
const RERUN = 'vitest run --coverage && vitest-budgets';
const caller = (script, budgets = [SUITE]) => ({
  dir: 'livediagram/apps/api',
  script,
  picks: [{ file: 'src/a.test.ts', budgets }],
});

test('a suite is held where its caller is rerun plain, or its workspace never measures coverage', () => {
  assert.deepEqual(unheldSuites([SUITE], [caller(RERUN)]), []);
  assert.deepEqual(unheldSuites([SUITE], [caller(undefined)]), []);
});

test("a suite is missed where its caller's coverage has no plain rerun", () => {
  assert.deepEqual(unheldSuites([SUITE], [caller(RERUN), caller('vitest run --coverage')]), [
    `${SUITE}: called by livediagram/apps/api/src/a.test.ts, with no vitest-budgets in its test:coverage`,
  ]);
});

test('a budget written in a test file itself is not a suite', () => {
  const own = caller('vitest run --coverage', ['livediagram/apps/api/src/a.test.ts']);
  assert.deepEqual(unheldSuites([], [own]), []);
});

test("a suite is missed where no test file's imports lead to it", () => {
  assert.deepEqual(unheldSuites([SUITE], [caller(RERUN, [])]), [
    `${SUITE}: no test file's imports lead to it`,
  ]);
});
