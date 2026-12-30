// The worker redirect guard (docs/ci.md "Fetches Workers can send"): no shipped source file asks a fetch or a Request
// for `redirect: 'error'`. Cloudflare Workers throw on the value itself, before anything is sent, unless a compatibility
// flag no Worker here sets is on; Node takes it, so unit tests pass on code that always fails once deployed. Continue
// with GitHub shipped that way (Work Tracker 2063).
//
//   node .github/scripts/worker-redirect-guard.mjs
//
// `git grep` finds the few files that hold the words, so only those are read.

import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isScanned } from './raw-html-guard.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const REFUSED = /\bredirect['"]?\s*[:=]\s*(['"`])error\1/g;

/**
 * Every refused fetch option in a file's text, as `file:line`. Comments are left out, so code may say why.
 * @param {string} file
 * @param {string} text
 * @returns {string[]}
 */
export function refusedRedirects(file, text) {
  const lines = text.split('\n');
  return [...text.matchAll(REFUSED)]
    .map((m) => text.slice(0, m.index).split('\n').length)
    .filter((line) => !/^\s*(?:\/\/|\*|\/\*)/.test(lines[line - 1] ?? ''))
    .map((line) => `${file}:${line}`);
}

function main() {
  const run = spawnSync('git', ['grep', '-lzE', 'redirect.*error'], {
    cwd: ROOT,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  });
  // 1 is "no file matched"; anything else means the guard did not look, which must not pass for a clean tree.
  if (run.status !== 0 && run.status !== 1) throw new Error(`git grep failed: ${run.stderr}`);
  const hits = run.stdout
    .split('\0')
    .filter((file) => file && isScanned(file))
    .flatMap((file) => refusedRedirects(file, readFileSync(path.join(ROOT, file), 'utf8')));
  if (hits.length === 0) return;
  console.error(
    `redirect: 'error', which Workers refuse to send (docs/ci.md "Fetches Workers can send"):\n` +
      hits.map((h) => `  ${h}`).join('\n') +
      "\n\nUse redirect: 'manual' and treat an answer that is not ok as a failure.",
  );
  process.exitCode = 1;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
