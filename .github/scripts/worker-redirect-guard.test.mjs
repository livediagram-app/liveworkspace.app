import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { refusedRedirects } from './worker-redirect-guard.mjs';

// The worker redirect guard (docs/ci.md "Fetches Workers can send").

describe('refusedRedirects', () => {
  it('names the line of each one, on a fetch, in options kept apart and in an assignment', () => {
    const text = [
      "await fetch(url, { redirect: 'error' });",
      'const init = {',
      '  "redirect": "error",',
      '};',
      "init.redirect = 'error';",
    ].join('\n');
    assert.deepEqual(refusedRedirects('a.ts', text), ['a.ts:1', 'a.ts:3', 'a.ts:5']);
  });

  it('lets the values Workers take, and a comment that says why, through', () => {
    const text = [
      "await fetch(url, { redirect: 'manual' });",
      "await fetch(url, { redirect: 'follow' });",
      "// Not `redirect: 'error'`: Workers refuse it.",
      " * redirect: 'error' throws there.",
      "redirectTo('error');",
    ].join('\n');
    assert.deepEqual(refusedRedirects('a.ts', text), []);
  });
});
