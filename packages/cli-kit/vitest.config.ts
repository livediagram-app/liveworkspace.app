import { defineProject } from '@liveworkspace/vitest-config';

const FULL = { statements: 100, branches: 100, functions: 100, lines: 100 };

// The parts of a CLI's run that need no product's verbs are held at 100% here; the rest of `src/app` is through
// livedocuments' CLI, whose verbs it runs over (livedocuments/apps/cli/vitest.config.ts).
export default defineProject({
  test: {
    coverage: {
      thresholds: {
        'src/app/failure-of.ts': FULL,
        'src/app/print.ts': FULL,
        'src/app/read-copies.ts': FULL,
        'src/app/route.ts': FULL,
        'src/app/room-stream.ts': FULL,
      },
    },
  },
});
