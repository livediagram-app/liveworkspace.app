import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';

// A scroll a script glides is motion CSS cannot still, so each asks prefersReducedMotion() first
// (packages/ui/src/motion-preference.ts: the device's setting, or Settings' Reduce Motion). A bare
// `behavior: 'smooth'` glides for someone who asked for none.
const root = fileURLToPath(new URL('../../', import.meta.url));

it('never glides a scroll without asking whether motion is reduced', () => {
  let found = '';
  try {
    found = execFileSync(
      'git',
      ['grep', '-nE', String.raw`behavior: ?['"]smooth`, '--', '*.ts', '*.tsx', '*.js', '*.mjs'],
      { cwd: root, encoding: 'utf8' },
    );
  } catch {
    // git grep exits 1 when nothing matches.
  }
  expect(found.split('\n').filter((line) => line && !/\.test\.[jt]sx?:/.test(line))).toEqual([]);
});
