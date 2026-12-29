import { defineConfig } from 'vitest/config';
import { localPaths } from '@liveworkspace/vitest-config/local-paths';

// Components render under jsdom with React's automatic JSX runtime, as the apps' Next builds compile them.
export default defineConfig({
  plugins: [localPaths()],
  oxc: { jsx: { runtime: 'automatic' } },
  test: {
    environment: 'jsdom',
    setupFiles: ['@liveworkspace/vitest-config/jsdom-baseline', './src/test/setup.ts'],
  },
  resolve: { dedupe: ['react', 'react-dom'] },
});
