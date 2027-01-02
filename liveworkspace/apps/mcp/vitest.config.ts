import { fileURLToPath } from 'node:url';
import { defineProject } from '@liveworkspace/vitest-config';

export default defineProject({
  // The test suite's own helpers are not shipped code.
  test: { coverage: { exclude: ['src/testing/**'] } },
  // The Workers runtime's own module, which node has not: shared-items.test.ts runs the real index and liveplanner's
  // real api routes behind this Worker (@liveworkspace/api-kit's testing/cloudflare-workers.ts).
  resolve: {
    alias: {
      'cloudflare:workers': fileURLToPath(
        new URL('../../../packages/api-kit/src/testing/cloudflare-workers.ts', import.meta.url),
      ),
    },
  },
});
