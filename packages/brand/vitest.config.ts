import { defineConfig } from 'vitest/config';
import { localPaths } from '@liveworkspace/vitest-config/local-paths';

// The logo renders under jsdom with React's automatic JSX runtime, as the apps' Next builds compile it.
export default defineConfig({
  plugins: [localPaths()],
  oxc: { jsx: { runtime: 'automatic' } },
  test: { environment: 'jsdom', setupFiles: ['@liveworkspace/vitest-config/jsdom-baseline'] },
  resolve: { dedupe: ['react', 'react-dom'] },
});
