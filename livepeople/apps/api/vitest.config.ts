import { fileURLToPath } from 'node:url';
import { defineProject } from '@liveworkspace/vitest-config';

const full = { statements: 100, branches: 100, functions: 100, lines: 100 };

export default defineProject({
  // The Workers runtime's own module, which node has not.
  resolve: {
    alias: {
      'cloudflare:workers': fileURLToPath(
        new URL('../../../packages/api-kit/src/testing/cloudflare-workers.ts', import.meta.url),
      ),
    },
  },
  test: {
    coverage: {
      // What decides who may do what to someone's file, and what may leave it. A gap here fails by giving the right
      // answer to the wrong person, which nothing in production would notice.
      thresholds: {
        'src/person/request.ts': full,
        'src/person/caller.ts': full,
        'src/person/leaves.ts': full,
      },
    },
  },
});
