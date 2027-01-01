import { fileURLToPath } from 'node:url';
import { configDefaults } from 'vitest/config';
import { defineProject } from '@liveworkspace/vitest-config';

// Node is the default environment. A file that renders opts in with a `// @vitest-environment jsdom` docblock.
// `@/` is tsconfig.json's own alias.
export default defineProject({
  // Next compiles JSX with the automatic runtime (no React import in
  // scope), so any .tsx module a test touches (e.g. the template
  // preview switches) must be transformed the same way here or it
  // throws "React is not defined" at render time.
  oxc: { jsx: { runtime: 'automatic' } },
  // The e2e/ Playwright smoke suite uses the same `.spec.ts`
  // extension but runs under Playwright, not Vitest: keep it out of
  // the unit run (it has its own `test:e2e` script).
  test: {
    // Playwright's specs run under Playwright; pure helpers beside them keep unit tests here.
    exclude: [...configDefaults.exclude, 'e2e/**/*.spec.ts'],
    // Unmounts rendered trees after each test (the shared setup file says why).
    setupFiles: ['@liveworkspace/vitest-config/react-cleanup'],
    // The editor's source spans app/, components/ and hooks/ beside lib/ and src/: the report counts
    // all of it, so untested components show as such rather than vanishing from the total.
    coverage: {
      // Code only: the folders also hold fixtures (`.svg`, `.json`, ...) that are not source.
      include: ['{app,components,hooks,lib,src}/**/*.{ts,tsx}'],
    },
  },
  resolve: {
    // One React for the app and the packages it renders.
    dedupe: ['react', 'react-dom'],
    alias: {
      '@': fileURLToPath(new URL('./', import.meta.url)),
    },
  },
});
