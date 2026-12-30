import { defineProject } from '@liveworkspace/vitest-config';

const WHOLE = { statements: 100, branches: 100, functions: 100, lines: 100 };

// What decides who a caller is, or what they may do, is held at 100%, as each product's api holds its own GATE_KEEPERS.
export default defineProject({
  test: {
    coverage: {
      thresholds: {
        // A gap here hands a request somebody else's identity.
        'src/person-identity.ts': WHOLE,
      },
    },
  },
});
