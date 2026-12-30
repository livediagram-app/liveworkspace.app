import { defineProject } from '@liveworkspace/vitest-config';

// The CLI runs on fakes (an in-memory CliIo), so every line and branch is covered except the process wiring
// in entry.ts and node-io.ts and the fakes themselves (docs/specs/015-api/blueprints/cli.md "Testing"). The run every
// product CLI shares needs a whole product's verbs to test, so it is held at 100% here, through this one's; the parts
// of it that need none are tested in cli-kit itself.
export default defineProject({
  test: {
    coverage: {
      allowExternal: true,
      include: [
        'src/**/*.ts',
        '../../../packages/cli-kit/src/app/{run,route,local-commands,telemetry,workbench-pair}.ts',
      ],
      exclude: ['src/entry.ts', 'src/node-io.ts', 'src/testing/**'],
      thresholds: { lines: 100, branches: 100, functions: 100, statements: 100 },
    },
  },
});
