import { defineConfig } from 'vitest/config';
import { localPaths } from '@liveworkspace/vitest-config/local-paths';

export default defineConfig({
  plugins: [localPaths()],
  test: {
    globals: false,
    environment: 'node',
    include: ['src/**/*.test.ts', 'scripts/**/*.test.ts'],
  },
});
