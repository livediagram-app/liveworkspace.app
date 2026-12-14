import { existsSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { REPO, SITE, read, scan, tokensOf } from './lib/stylesheet-scan';

// The site's own stylesheet (app/globals.css) is the only one most pages load, and it scans the site and the few
// package files it names (liveworkspace/docs/specs/010-site/site.md "Stylesheets"). A package component one of those
// pages draws, from a file the sheet doesn't scan, gets only the classes something else happens to emit: its light
// colours, used everywhere, and not its `dark:` ones. The Organisations page's Create an Organisation drew the
// Explorer's New Team dialog so, its Add to Organisation panel a light slab in the dark dialog (Work Tracker 1828).
// This guard follows what the sheet's own site files import from a package's entry points (`@liveworkspace/x/y`, not
// a package's whole barrel), through that package's own files, and fails when one of them has a `dark:` class the
// sheet never emits. The fix is an `@source` line for the file in app/globals.css.

/** Where each workspace package lives, by name: `packages/*` and every product's `packages/*`. */
function workspacePackages(): Map<string, string> {
  const found = new Map<string, string>();
  const roots = [REPO, ...readdirSync(REPO).map((d) => join(REPO, d))].map((d) =>
    join(d, 'packages'),
  );
  for (const root of roots) {
    if (!existsSync(root) || !statSync(root).isDirectory()) continue;
    for (const dir of readdirSync(root)) {
      const manifest = join(root, dir, 'package.json');
      if (existsSync(manifest)) found.set(manifestOf(manifest).name, join(root, dir));
    }
  }
  return found;
}

type Exported = string | { import?: Exported; default?: Exported; types?: Exported } | null;
type Manifest = { name: string; exports?: Record<string, Exported> };
const manifestOf = (path: string) => JSON.parse(read(path)) as Manifest;

const EXTENSIONS = ['', '.ts', '.tsx', '/index.ts', '/index.tsx'];

function sourceFile(base: string): string | null {
  const stem = base.replace(/\.js$/, '');
  for (const ext of EXTENSIONS) {
    const path = stem + ext;
    if (existsSync(path) && statSync(path).isFile()) return path;
  }
  return null;
}

const target = (value: Exported | undefined): string | null =>
  typeof value === 'string'
    ? value
    : value
      ? target(value.import ?? value.default ?? value.types ?? null)
      : null;

/** A package specifier's file through the package's `exports`, or null for a barrel or anything else. */
function entryFile(
  spec: string,
  packages: Map<string, string>,
): { file: string; root: string } | null {
  const name = spec
    .split('/')
    .slice(0, spec.startsWith('@') ? 2 : 1)
    .join('/');
  const root = packages.get(name);
  if (!root || spec === name) return null;
  const exportsField = manifestOf(join(root, 'package.json')).exports;
  const path = target(exportsField?.[`.${spec.slice(name.length)}`]);
  const file = path ? sourceFile(join(root, path)) : null;
  return file ? { file, root } : null;
}

// Every specifier a file imports or re-exports for its values, static or lazy (`import('./x')`); type-only imports
// draw nothing.
const IMPORTS =
  /(?:^|[\s;}])(?:import|export)(?!\s+type\s)(?:[\s\w{},*]*?from\s*)?\s*\(?\s*['"]([^'"\n]+)['"]/g;
export const importsOf = (text: string): string[] => [...text.matchAll(IMPORTS)].map(([, s]) => s!);

// The site's files that hold the Explorer's hosts (its library, inbox and share wiring): what they pull from a
// package is drawn by the Explorer, under its own sheet (app/explorer/explorer.css), not by these pages.
const EXPLORER_HOSTS = join(SITE, 'lib/explorer/');

/** Each package file the sheet's own site files reach through an entry point, with the site file that reaches it. */
export function reached(
  siteFiles: string[],
  packages: Map<string, string>,
  text: (file: string) => string = read,
): Map<string, string> {
  const from = new Map<string, string>();
  const queue: { file: string; root: string; via: string }[] = [];
  for (const site of siteFiles) {
    if (site.startsWith(EXPLORER_HOSTS)) continue;
    for (const spec of importsOf(text(site))) {
      if (spec.startsWith('.') || spec.startsWith('@/')) continue;
      const entry = entryFile(spec, packages);
      if (entry) queue.push({ ...entry, via: relative(SITE, site) });
    }
  }
  while (queue.length) {
    const { file, root, via } = queue.pop()!;
    if (from.has(file)) continue;
    from.set(file, via);
    for (const spec of importsOf(text(file))) {
      if (!spec.startsWith('.')) continue;
      const next = sourceFile(join(dirname(file), spec));
      if (next?.startsWith(`${root}/`) && /\.tsx?$/.test(next))
        queue.push({ file: next, root, via });
    }
  }
  return from;
}

/** A file's `dark:` classes the sheet doesn't emit. */
export const missingDark = (text: string, emitted: Set<string>): string[] =>
  [...new Set(tokensOf(text))].filter((t) => /(^|:)dark:/.test(t) && !emitted.has(t)).sort();

describe("the site's sheet emits the dark classes of every package piece its pages draw", () => {
  const globals = scan('app/globals.css');
  const packages = workspacePackages();
  let gaps: string[] = [];
  let size = 0;
  const ms = cpuMsOf(() => {
    const site = [...globals.files].filter(
      (f) => f.startsWith(`${SITE}/`) && /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f),
    );
    const files = reached(site, packages);
    size = files.size;
    gaps = [...files]
      .filter(([file]) => !globals.files.has(file) && !/\.test\.tsx?$/.test(file))
      .flatMap(([file, via]) => {
        const missing = missingDark(read(file), globals.tokens);
        return missing.length
          ? [`${relative(REPO, file)} (from ${via}): ${missing.join(' ')}`]
          : [];
      });
  });

  it('follows the entry points within budget', () => {
    expect(size).toBeGreaterThan(100);
    expect(ms).toBeLessThan(cpuBudgetMs(5_000));
  });

  it('leaves no dark class unemitted', () => {
    expect(gaps).toEqual([]);
  });

  it('scans the New Team dialog Create an Organisation opens', () => {
    const dialog = join(REPO, 'packages/explorer/src/teams/TeamFormDialog.tsx');
    expect(globals.files.has(dialog)).toBe(true);
  });

  it('finds a dark class drawn through an entry point and missing from the sheet', () => {
    const pkg = join(REPO, 'packages/explorer');
    const texts: Record<string, string> = {
      [join(SITE, 'components/Page.tsx')]:
        "import { TeamFormDialog } from '@liveworkspace/explorer/new-team';\nimport type { X } from '@liveworkspace/explorer/approvals';",
      [join(SITE, 'lib/explorer/host.ts')]:
        "import { x } from '@liveworkspace/explorer/approvals';",
    };
    const files = reached(Object.keys(texts), packages, (f) => texts[f] ?? read(f));
    expect(files.get(join(pkg, 'src/teams/TeamFormDialog.tsx'))).toBe('components/Page.tsx');
    expect(files.get(join(pkg, 'src/ui/Dialog.tsx'))).toBe('components/Page.tsx');
    // Type-only imports and the Explorer's hosts reach nothing.
    expect([...files.keys()].some((f) => f.includes('/src/approvals/'))).toBe(false);
    // Built from parts, so this file (which the sheet scans) doesn't emit the class it checks for.
    const panel = ['dark', 'bg-brand-500/[0.07]'].join(':');
    const hint = ['dark', 'text-slate-400'].join(':');
    expect(missingDark(`'bg-brand-50/60 ${panel} ${hint}'`, new Set([hint]))).toEqual([panel]);
  });

  it('reads static, re-exported and lazy imports, never type-only ones', () => {
    expect(
      importsOf(
        "import a from './a';\nexport { b } from './b';\nconst C = lazy(() => import('./c'));\nimport type { D } from './d';\nimport './e.css';",
      ),
    ).toEqual(['./a', './b', './c', './e.css']);
  });
});
