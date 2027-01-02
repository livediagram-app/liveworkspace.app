import { defineConfig } from 'vitest/config';
import { localPaths } from '@liveworkspace/vitest-config/local-paths';
import { reactCompiled } from '@liveworkspace/vitest-config/react-compiled';

// Components render under jsdom with React's automatic JSX runtime, as the apps' Next builds compile them.
export default defineConfig({
  plugins: [reactCompiled(), localPaths()],
  oxc: { jsx: { runtime: 'automatic' } },
  test: {
    environment: 'jsdom',
    setupFiles: [
      '@liveworkspace/vitest-config/jsdom-baseline',
      '@liveworkspace/vitest-config/react-cleanup',
    ],
  },
  resolve: { dedupe: ['react', 'react-dom'] },
});
