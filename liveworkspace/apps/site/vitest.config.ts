import { fileURLToPath } from 'node:url';
import { defineProject } from '@liveworkspace/vitest-config';

// Next compiles JSX with the automatic runtime, so tests that render a component do too. `@/` is the
// site's root, as in tsconfig.json, so a test can render a component that imports through it.
// e2e/*.spec.ts are Playwright's (playwright.config.ts), run against the built export. react-cleanup unmounts every
// render after its test, so no React work outlives the jsdom teardown (vitest.setup.test.tsx guards it).
export default defineProject({
  oxc: { jsx: { runtime: 'automatic' } },
  test: {
    exclude: ['**/node_modules/**', 'e2e/**'],
    setupFiles: ['@liveworkspace/vitest-config/react-cleanup'],
  },
  resolve: { alias: { '@': fileURLToPath(new URL('.', import.meta.url)) } },
});
