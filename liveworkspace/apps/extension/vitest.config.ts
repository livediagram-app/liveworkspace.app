import { defineProject } from '@liveworkspace/vitest-config';

// The surfaces run on a chrome.* stand-in (src/test/setup.ts). Left out of coverage: the pages' and content scripts'
// entry files (they only mount), the background's wiring of browser events (main.ts, driven by the e2e check), and the
// build scripts.
export default defineProject({
  oxc: { jsx: { runtime: 'automatic' } },
  resolve: { dedupe: ['react', 'react-dom'] },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
    setupFiles: ['src/test/setup.ts'],
    coverage: {
      include: ['src/**/*.{ts,tsx}'],
      exclude: [
        'src/**/*.test.*',
        'src/test/**',
        'src/**/main.tsx',
        'src/background/main.ts',
        'src/manifest.ts',
        'src/shared/vite-env.d.ts',
      ],
    },
  },
});
