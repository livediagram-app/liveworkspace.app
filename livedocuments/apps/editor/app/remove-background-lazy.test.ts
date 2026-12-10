// Remove Background's model never enters a first load (docs/specs/009-elements/remove-background.md "Performance").
// The worker, ONNX Runtime and the model's parts are reached only through run-cutout.ts, which the hook imports
// dynamically when Remove Background is pressed. Everything the editor imports statically (the store, the bar's
// progress words) holds none of them.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = join(__dirname, '..');
const read = (path: string) => readFileSync(join(root, path), 'utf8');
const staticImports = (src: string) =>
  [...src.matchAll(/^import\s+(?!type\b)[^;]*?from\s+'([^']+)'/gms)].map((m) => m[1]!);

const HEAVY =
  /run-cutout|remove-background\.worker|onnxruntime-web|model-files|model-download|cutout-pipeline/;

function sources(dir: string): string[] {
  return readdirSync(join(root, dir)).flatMap((name) => {
    const path = join(dir, name);
    if (name === 'node_modules' || name.startsWith('.')) return [];
    if (statSync(join(root, path)).isDirectory()) return sources(path);
    return /\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

describe('Remove Background’s first load', () => {
  it('imports the cutout only dynamically, from the hook', () => {
    const src = read('hooks/canvas/useRemoveBackground.ts');
    expect(staticImports(src).filter((p) => HEAVY.test(p))).toEqual([]);
    expect(src).toContain("import('@/lib/remove-background/run-cutout')");
  });

  it('has no static import of the worker, ONNX Runtime or the model outside lib/remove-background', () => {
    const offenders = ['app', 'components', 'hooks', 'lib']
      .flatMap(sources)
      .filter((path) => !path.startsWith(join('lib', 'remove-background')))
      .filter((path) => staticImports(read(path)).some((p) => HEAVY.test(p)));
    expect(offenders).toEqual([]);
  });

  it('keeps the store and progress words free of the heavy pieces', () => {
    for (const file of ['remove-background-store.ts', 'progress.ts', 'protocol.ts']) {
      expect(
        staticImports(read(`lib/remove-background/${file}`)).filter((p) => HEAVY.test(p)),
      ).toEqual([]);
    }
  });
});
