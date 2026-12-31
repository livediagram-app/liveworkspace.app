import { defineProject } from '@liveworkspace/vitest-config';

// The decoders and the SVG's rules read files a stranger wrote: what they do with each kind is held by tests.
export default defineProject({
  test: {
    coverage: {
      exclude: ['**/*.{test,spec}.*', '**/*.d.ts', 'src/testing/**'],
      thresholds: { lines: 97, branches: 89, functions: 97, statements: 95 },
    },
  },
});
