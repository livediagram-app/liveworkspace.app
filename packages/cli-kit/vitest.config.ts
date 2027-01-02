import { defineProject } from '@liveworkspace/vitest-config';

const FULL = { statements: 100, branches: 100, functions: 100, lines: 100 };

// The parts of a CLI's run that need no product's verbs, and its commands over one item (run here through a product of
// cli-kit's own, testing/livetest-item.ts), are held at 100% here; the rest of `src/app` is through
// livedocuments' CLI, whose verbs it runs over (livedocuments/apps/cli/vitest.config.ts).
export default defineProject({
  test: {
    coverage: {
      thresholds: {
        'src/app/answer.ts': FULL,
        'src/app/failure-of.ts': FULL,
        'src/app/help.ts': FULL,
        'src/app/print.ts': FULL,
        'src/app/read-copies.ts': FULL,
        'src/app/route.ts': FULL,
        'src/app/room-stream.ts': FULL,
        'src/item/*.ts': FULL,
      },
    },
  },
});
