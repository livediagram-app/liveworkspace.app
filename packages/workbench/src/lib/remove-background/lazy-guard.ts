import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

// Test-only. Remove Background's model never enters a first load
// (liveworkspace/docs/specs/011-workbench/remove-background.md "Performance"): the worker, ONNX Runtime and the model's
// file are reached only through run-cutout.ts, which the shared hook imports dynamically when Remove Background is
// pressed. Everything an editor imports statically (the hook, the store, the bar, the menu tile) holds none of them.
// The package's own test checks the package; each editor's `app/remove-background-lazy.test.ts` calls
// `heavyStaticImports` with its own folder, so an editor that reaches past the hook fails there.

/** The modules that may only load on a press. */
export const HEAVY_REMOVE_BACKGROUND =
  /run-cutout|remove-background\.worker|onnxruntime-web|model-files|model-download|cutout-pipeline/;

const SKIPPED_DIRS = new Set(['node_modules', '.next', '.open-next', 'coverage', 'dist', 'e2e']);

/** A source's static (non-type) imports. */
export function staticImports(src: string): string[] {
  return [...src.matchAll(/^import\s+(?!type\b)[^;]*?from\s+'([^']+)'/gms)].map((m) => m[1]!);
}

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (SKIPPED_DIRS.has(name) || name.startsWith('.')) return [];
    if (statSync(path).isDirectory()) return sources(path);
    return /\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

/** Every source under `root` (its `dirs`, tests aside, and less the `allowed` folder) that statically imports a heavy
 *  module, as a path from `root`. Empty when the first load is clean. */
export function heavyStaticImports(
  root: string,
  dirs: readonly string[],
  allowed?: string,
): string[] {
  return dirs
    .flatMap((dir) => sources(join(root, dir)))
    .map((path) => relative(root, path).split(sep).join('/'))
    .filter((path) => !allowed || !path.startsWith(allowed))
    .filter((path) =>
      staticImports(readFileSync(join(root, path), 'utf8')).some((p) =>
        HEAVY_REMOVE_BACKGROUND.test(p),
      ),
    );
}
