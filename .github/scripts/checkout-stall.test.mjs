// A checkout whose connection goes silent gives up and tries again (docs/ci.md "A stalled checkout"): read from the
// workflows as they are.
import assert from 'node:assert/strict';
import { globSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

const root = fileURLToPath(new URL('../../', import.meta.url));
const checksOut = globSync('.github/workflows/*.yml', { cwd: root })
  .map((path) => ({ path, text: readFileSync(`${root}${path}`, 'utf8') }))
  .filter(({ text }) => text.includes('uses: actions/checkout@'));

test('every workflow that checks out gives up on a silent connection', () => {
  assert.ok(checksOut.length > 5);
  for (const { path, text } of checksOut) {
    // The workflow's own `env:`, which every job of it takes: from its line to the next unindented one.
    const [, env = ''] = /^env:\n((?:[ #].*\n|\n)*)/m.exec(text) ?? [];
    assert.match(env, /^ {2}GIT_HTTP_LOW_SPEED_LIMIT: '1'$/m, path);
    assert.match(env, /^ {2}GIT_HTTP_LOW_SPEED_TIME: '60'$/m, path);
  }
});
