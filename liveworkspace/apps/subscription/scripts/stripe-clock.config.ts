import { defineConfig } from 'vitest/config';
import { localPaths } from '@liveworkspace/vitest-config/local-paths';

// Runs scripts/stripe-clock.ts, which talks to Stripe's test mode: apart from the Worker's own tests, so no run of those
// ever does. The months are waited for at Stripe, one journey at a time.
export default defineConfig({
  plugins: [localPaths()],
  test: {
    globals: false,
    environment: 'node',
    include: ['scripts/stripe-clock.ts'],
    testTimeout: 10 * 60 * 1000,
    hookTimeout: 5 * 60 * 1000,
    fileParallelism: false,
  },
});
