import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { HEAVY_REMOVE_BACKGROUND, heavyStaticImports, staticImports } from './lazy-guard';

// liveworkspace/docs/specs/011-workbench/remove-background.md "Performance": nothing of the model in a first load.
const src = join(__dirname, '..', '..');
const read = (path: string) => readFileSync(join(src, path), 'utf8');

describe('Remove Background’s first load, in the package', () => {
  it('imports the cutout only dynamically, from the hook', () => {
    const hook = read('hooks/canvas/useRemoveBackground.ts');
    expect(staticImports(hook).filter((p) => HEAVY_REMOVE_BACKGROUND.test(p))).toEqual([]);
    expect(hook).toContain("import('../../lib/remove-background/run-cutout')");
  });

  it('has no static import of the worker, ONNX Runtime or the model outside lib/remove-background', () => {
    expect(
      heavyStaticImports(src, ['components', 'hooks', 'lib'], 'lib/remove-background/'),
    ).toEqual([]);
  });

  it('keeps the store, the progress words and the protocol free of the heavy pieces', () => {
    for (const file of ['remove-background-store.ts', 'progress.ts', 'protocol.ts']) {
      expect(
        staticImports(read(`lib/remove-background/${file}`)).filter((p) =>
          HEAVY_REMOVE_BACKGROUND.test(p),
        ),
      ).toEqual([]);
    }
  });
});

describe('heavyStaticImports', () => {
  const root = mkdtempSync(join(tmpdir(), 'rb-lazy-'));
  afterAll(() => rmSync(root, { recursive: true, force: true }));

  it('names a file that imports a heavy module statically, never a type import, a test or a skipped folder', () => {
    mkdirSync(join(root, 'app', 'node_modules'), { recursive: true });
    mkdirSync(join(root, 'app', 'inner'), { recursive: true });
    writeFileSync(
      join(root, 'app', 'inner', 'bad.ts'),
      "import { runCutout } from '@liveworkspace/workbench/lib/remove-background/run-cutout';\n",
    );
    writeFileSync(
      join(root, 'app', 'typed.ts'),
      "import type { CutoutResult } from '@liveworkspace/workbench/lib/remove-background/run-cutout';\n",
    );
    writeFileSync(
      join(root, 'app', 'bad.test.ts'),
      "import { runCutout } from '@liveworkspace/workbench/lib/remove-background/run-cutout';\n",
    );
    writeFileSync(
      join(root, 'app', 'node_modules', 'x.ts'),
      "import * as ort from 'onnxruntime-web';\n",
    );
    writeFileSync(join(root, 'app', 'notes.md'), "import x from 'onnxruntime-web';\n");
    expect(heavyStaticImports(root, ['app'])).toEqual(['app/inner/bad.ts']);
    expect(heavyStaticImports(root, ['app'], 'app/inner/')).toEqual([]);
  });
});
