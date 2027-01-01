import { mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { budgetImports } from './budget-imports.js';
import { budgetFiles, budgetPicks } from './budgets.js';

// docs/ci.md "Speed budgets": a budget in a shared suite is held only when vitest-budgets picks the test that calls it.
const roots = [];
afterEach(() => roots.splice(0).forEach((r) => rmSync(r, { recursive: true, force: true })));

const BUDGET = "import { cpuBudgetMs } from '@liveworkspace/vitest-config/cpu-time';\n";
const SUITE = `${BUDGET}export const describeSpeed = () => cpuBudgetMs(5);\n`;

/** A repo with a product api (`api/`) that has a shared package (`core/`) installed as pnpm links it. */
function repo(files, exports = { './*': './src/*.ts' }) {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'budget-imports-')));
  roots.push(root);
  const all = {
    'api/package.json': JSON.stringify({ name: '@livediagram/api' }),
    'core/package.json': JSON.stringify({ name: '@liveworkspace/core', exports }),
    ...files,
  };
  for (const [path, text] of Object.entries(all)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  mkdirSync(join(root, 'api/node_modules/@liveworkspace'), { recursive: true });
  symlinkSync(join(root, 'core'), join(root, 'api/node_modules/@liveworkspace/core'));
  return root;
}

/** The files holding a budget that `api/src/a.test.ts` reaches, from the repo's root. */
function reached(files, exports) {
  const root = repo(files, exports);
  return budgetImports()
    .reached(join(root, 'api/src/a.test.ts'))
    .map((file) => relative(root, file));
}

describe('a budget in a shared suite', () => {
  it('has the plain rerun pick the test file that calls the suite', () => {
    const files = {
      'api/src/a.test.ts':
        "import { describeSpeed } from '@liveworkspace/core/testing/speed-suite';\n",
      'api/src/b.test.ts':
        "import { describeOther } from '@liveworkspace/core/testing/other-suite';\n",
      'core/src/testing/other-suite.ts': "import { it } from 'vitest';\n",
    };
    const without = repo({ ...files, 'core/src/testing/speed-suite.ts': 'export const x = 1;\n' });
    expect(budgetFiles(join(without, 'api'))).toEqual([]);
    const root = repo({ ...files, 'core/src/testing/speed-suite.ts': SUITE });
    expect(budgetFiles(join(root, 'api'))).toEqual(['src/a.test.ts']);
    expect(budgetPicks(join(root, 'api'))).toEqual([
      { file: 'src/a.test.ts', budgets: [join(root, 'core/src/testing/speed-suite.ts')] },
    ]);
  });

  it('is found behind another suite, and through a loop of imports', () => {
    expect(
      reached({
        'api/src/a.test.ts': "import '@liveworkspace/core/outer';\n",
        'core/src/outer.ts': "export * from './inner';\nimport './outer';\n",
        'core/src/inner.ts': `import './outer';\n${SUITE}`,
      }),
    ).toEqual(['core/src/inner.ts']);
  });

  it('is still found by a later test once an earlier one reached nothing', () => {
    const root = repo({
      'api/src/a.test.ts': "import './plain';\n",
      'api/src/b.test.ts': "import './plain';\nimport './speed';\n",
      'api/src/plain.ts': '',
      'api/src/speed.ts': SUITE,
    });
    expect(budgetFiles(join(root, 'api'))).toEqual(['src/b.test.ts']);
  });

  it('is not one for a file that only names the import in a comment or a type', () => {
    expect(
      reached({
        'api/src/a.test.ts': "import './bindings';\nimport type { Kit } from './kit';\n",
        'api/src/bindings.ts': '/** The clock (`@liveworkspace/vitest-config/cpu-time`). */\n',
        'api/src/kit.ts': SUITE,
      }),
    ).toEqual([]);
  });
});

describe('the imports it follows', () => {
  it.each([
    ['a path without its ending', './kit', 'api/src/kit.tsx'],
    ['a folder', './kit', 'api/src/kit/index.ts'],
    ['a .js path to a .ts file', './kit.js', 'api/src/kit.ts'],
    ['a path with a query', './kit?compiled', 'api/src/kit.ts'],
    ['the workspace alias', '@/lib/kit', 'api/lib/kit.ts'],
    ['the whole package', '@liveworkspace/core', 'core/src/index.ts'],
    ['a named export', '@liveworkspace/core/named', 'core/lib/named.ts'],
    ['an export with types', '@liveworkspace/core/typed', 'core/lib/typed.js'],
    ['an export pattern', '@liveworkspace/core/testing/kit', 'core/src/testing/kit.ts'],
  ])('%s', (_, specifier, file) => {
    const exports = {
      '.': './src/index.ts',
      './named': './lib/named.ts',
      './typed': { types: './lib/typed.d.ts', default: './lib/typed.js' },
      './*': './src/*.ts',
    };
    const files = { 'api/src/a.test.ts': `await import('${specifier}');\n`, [file]: SUITE };
    expect(reached(files, exports)).toEqual([file]);
  });

  it("a package's imports of itself by name", () => {
    expect(
      reached({
        'api/src/a.test.ts': "import '@liveworkspace/core/outer';\n",
        'core/src/outer.ts': "import '@liveworkspace/core/inner';\n",
        'core/src/inner.ts': SUITE,
      }),
    ).toEqual(['core/src/inner.ts']);
  });

  it('passes over what it cannot follow: dependencies, missing files, other kinds of file', () => {
    const files = {
      'api/src/a.test.ts': [
        "import 'vitest';",
        "import './gone';",
        "import './gone.js';",
        "import './words.json';",
        "import '@livediagram/not-installed/x';",
        "import '@liveworkspace/core/hidden';",
      ].join('\n'),
      'api/src/words.json': JSON.stringify(BUDGET),
      'core/src/hidden.ts': SUITE,
    };
    expect(reached(files, { './shown': './src/shown.ts' })).toEqual([]);
    expect(reached(files, undefined)).toEqual(['core/src/hidden.ts']);
  });

  it('passes over a package with no exports, and an alias outside any workspace', () => {
    const root = repo({
      'api/src/a.test.ts': "import '@liveworkspace/core/x';\n",
      'core/package.json': JSON.stringify({ name: '@liveworkspace/core' }),
      'core/src/x.ts': SUITE,
      'loose.test.ts': "import '@/x';\n",
    });
    expect(budgetFiles(root)).toEqual([]);
  });

  it('says which files hold a budget themselves', () => {
    const root = repo({ 'api/src/kit.ts': SUITE, 'api/src/plain.ts': '' });
    const imports = budgetImports();
    expect(imports.holds(join(root, 'api/src/kit.ts'))).toBe(true);
    expect(imports.holds(join(root, 'api/src/plain.ts'))).toBe(false);
  });
});
