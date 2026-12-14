import { defineProject } from '@liveworkspace/vitest-config';

// CSV is held at 100%: a gap runs a typed name as a formula in an admin's spreadsheet
// (liveworkspace/docs/specs/003-accounts/data-export.md, liveworkspace/docs/specs/004-index/team-audit-log.md).
export default defineProject({
  test: {
    coverage: {
      thresholds: {
        'src/csv.ts': { statements: 100, branches: 100, functions: 100, lines: 100 },
      },
    },
  },
});
