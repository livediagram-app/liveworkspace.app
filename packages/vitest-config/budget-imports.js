/**
 * Follows a test file's imports to the speed budgets in the suites it calls, for `vitest-budgets` (budgets.js) and
 * the repo's guard (.github/scripts/cpu-budget-guard.mjs). See docs/ci.md "Speed budgets".
 *
 * It reads source as text and follows the specifiers written in it: relative ones, the workspace's own `@/` alias,
 * and the repo's own packages (`@liveworkspace/*`, `@livediagram/*`, …) through their `exports`. Anything else is a
 * dependency, which holds no budget of ours. Each file is read once per `budgetImports()`.
 */
import { existsSync, readFileSync, realpathSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

/** The import every speed budget makes. */
export const BUDGET_IMPORT = '@liveworkspace/vitest-config/cpu-time';

/** `import … from 'x'`, `export … from 'x'`, `import 'x'` and `import('x')`. */
const SPECIFIER = /\b(?:from|import)\s*\(?\s*['"]([^'"\n]+)['"]/g;
/** A type-only import or re-export: gone when the file runs, so it brings in no suite. */
const TYPE_ONLY = /\b(?:import|export)\s+type\b[^'";]*?\bfrom\s*['"][^'"\n]+['"]/g;
const SOURCE = /\.[cm]?[jt]sx?$/;
const OWN_PACKAGE = /^(@live[a-z]+\/[^/]+)(\/.+)?$/;
const ENDINGS = ['.ts', '.tsx', '.js', '.mjs', '/index.ts', '/index.tsx', '/index.js', ''];

/** The file a path without its ending names, or null. @param {string} path */
function sourceAt(path) {
  const found = ENDINGS.map((ending) => path + ending).find((file) =>
    statSync(file, { throwIfNoEntry: false })?.isFile(),
  );
  if (found) return found;
  // TypeScript lets `./x.js` name `x.ts`.
  return path.endsWith('.js') ? sourceAt(path.slice(0, -3)) : null;
}

/**
 * The path an `exports` map gives for a subpath (`.` or `./x`), or null.
 * @param {Record<string, string | { default: string }>} exports
 * @param {string} subpath
 */
function exported(exports, subpath) {
  const pathOf = (entry) => (typeof entry === 'string' ? entry : entry.default);
  if (exports[subpath]) return pathOf(exports[subpath]);
  for (const [pattern, entry] of Object.entries(exports)) {
    const [before, after] = pattern.split('*');
    if (after === undefined || !subpath.startsWith(before) || !subpath.endsWith(after)) continue;
    const rest = subpath.slice(before.length, subpath.length - after.length);
    return pathOf(entry).replaceAll('*', rest);
  }
  return null;
}

/** A reader of imports that remembers every file and package it has seen. */
export function budgetImports() {
  /** @type {Map<string, { holds: boolean, next: string[] }>} */
  const files = new Map();
  /** @type {Map<string, { name?: string, exports?: any } | null>} */
  const manifests = new Map();
  /** Files whose imports lead to no budget, which no later walk needs to enter. @type {Set<string>} */
  const clear = new Set();

  const manifestOf = (dir) => {
    if (!manifests.has(dir)) {
      const path = join(dir, 'package.json');
      manifests.set(dir, existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : null);
    }
    return manifests.get(dir);
  };

  /** The nearest folder at or above `from` that `at` answers for. */
  const climb = (from, at) => {
    for (let dir = from; ; dir = dirname(dir)) {
      const found = at(dir);
      if (found || dir === dirname(dir)) return found;
    }
  };

  // As Node finds it: the nearest folder up that is the package itself or has it in its node_modules.
  const packageDir = (from, name) =>
    climb(from, (dir) => {
      if (manifestOf(dir)?.name === name) return dir;
      const installed = join(dir, 'node_modules', name);
      return existsSync(installed) ? realpathSync(installed) : null;
    });

  const find = (dir, specifier) => {
    if (specifier.startsWith('.')) return sourceAt(resolve(dir, specifier));
    if (specifier.startsWith('@/')) {
      const workspace = climb(dir, (up) => (manifestOf(up) ? up : null));
      return workspace && sourceAt(join(workspace, specifier.slice(2)));
    }
    const [, name, rest = ''] = specifier.match(OWN_PACKAGE) ?? [];
    const home = name ? packageDir(dir, name) : null;
    const path = home && exported(manifestOf(home)?.exports ?? {}, `.${rest}`);
    return path ? sourceAt(join(home, path)) : null;
  };

  const read = (file) => {
    let known = files.get(file);
    if (!known) {
      const text = SOURCE.test(file) ? readFileSync(file, 'utf8').replace(TYPE_ONLY, '') : '';
      const specifiers = [...text.matchAll(SPECIFIER)].map((match) => match[1]);
      known = {
        holds: specifiers.includes(BUDGET_IMPORT),
        next: specifiers
          .filter((specifier) => specifier !== BUDGET_IMPORT)
          // `./useThing?compiled` is the same file to a reader of its imports.
          .map((specifier) => find(dirname(file), specifier.split('?')[0]))
          .filter((path) => path !== null),
      };
      files.set(file, known);
    }
    return known;
  };

  return {
    /** Whether a file itself imports the CPU-time helpers. @param {string} file */
    holds: (file) => read(file).holds,
    /**
     * Every file with a budget that a test file brings in, itself included.
     * @param {string} test
     * @returns {string[]}
     */
    reached(test) {
      const seen = new Set([test]);
      // A Set hands out what is added while it is walked, so this visits each file once.
      for (const file of seen)
        for (const next of read(file).next) if (!clear.has(next)) seen.add(next);
      const budgets = [...seen].filter((file) => read(file).holds);
      if (budgets.length === 0) for (const file of seen) clear.add(file);
      return budgets;
    },
  };
}
