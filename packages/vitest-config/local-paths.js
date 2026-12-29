// Paths on the command line, as the package under test reads them (Work Tracker 2040).
//
// `vitest related <files>` resolves each file from the package, and `--coverage.include=<files>` is matched against the
// path of each file *from the package* (`src/x.ts`). A builder in a worktree (`.claude/worktrees/<name>/`) names the
// files the way git and the editor do, from the repo root (`packages/x/src/x.ts`) or absolute, so the first finds no
// tests and the second no source, and a coverage run reports 0 of 0 files. This plugin rewrites those two settings to
// the package's own paths: the same files in the main checkout and in a worktree, and a path already relative to the
// package is left as it is.

import { posix, relative, resolve } from 'node:path';

/**
 * `path` as the package at `root` reads it: an absolute path under the package, or one from the repo root that
 * runs through the package's folder, made relative to the package. Anything else (a package-relative path, a glob such
 * as `src/**`, a path in another package) is returned as it came. A leading `!` (a negated glob) is kept.
 *
 * @param {string} path
 * @param {string} root the package's folder, absolute
 * @param {string} repoRoot the monorepo's (or the worktree's) top folder, absolute
 * @returns {string}
 */
export function packagePath(path, root, repoRoot) {
  const negated = path.startsWith('!') ? '!' : '';
  const bare = path.slice(negated.length);
  const here = root;
  if (bare.startsWith(`${here}/`)) return negated + bare.slice(here.length + 1);
  const fromRepo = relative(repoRoot, root);
  if (fromRepo && !fromRepo.startsWith('..') && bare.startsWith(`${fromRepo}/`))
    return negated + posix.normalize(bare.slice(fromRepo.length + 1));
  return path;
}

/**
 * A Vite plugin that rewrites `test.coverage.include` and `test.related` (what `--coverage.include=` and `vitest related`
 * set) with `packagePath`. It sees the command line's values, which win over the config file's.
 *
 * @param {string} [repoRoot] defaults to the monorepo this file sits in; a worktree is its own copy of it
 * @returns {import('vite').Plugin}
 */
export function localPaths(repoRoot = resolve(import.meta.dirname, '../..')) {
  return {
    name: 'liveworkspace:local-paths',
    config(config) {
      const test = config.test;
      if (!test) return;
      const root = resolve(config.root ?? process.cwd());
      const rewrite = (list) => list.map((path) => packagePath(path, root, repoRoot));
      const coverage = test.coverage;
      if (Array.isArray(coverage?.include)) coverage.include = rewrite(coverage.include);
      if (Array.isArray(test.related)) test.related = rewrite(test.related);
    },
  };
}
