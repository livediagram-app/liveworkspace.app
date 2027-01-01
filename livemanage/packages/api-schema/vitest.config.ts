import { defineProject } from '@liveworkspace/vitest-config';

// Every line and branch is covered: these are the words and shapes every door agrees on.
export default defineProject({
  test: {
    coverage: {
      exclude: ['**/*.{test,spec}.*', '**/*.d.ts', 'src/__fixtures__/**'],
      thresholds: { lines: 100, branches: 100, functions: 100, statements: 100 },
    },
  },
});
