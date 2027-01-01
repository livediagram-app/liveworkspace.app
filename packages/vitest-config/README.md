# @liveworkspace/vitest-config

Shared [Vitest](https://vitest.dev) configuration for the monorepo. One place
for test conventions and coverage settings so workspaces don't each reinvent
them. See each product's `docs/specs/003-system-architecture/testing.md`, e.g.
[livediagram's](../../livediagram/docs/specs/003-system-architecture/testing.md).

## Usage

Add the dev dependencies to a workspace:

```jsonc
// package.json
"devDependencies": {
  "@liveworkspace/vitest-config": "workspace:*",
  "@vitest/coverage-v8": "^5.0.3",
  "vitest": "^5.0.3"
}
```

Add a one-line `vitest.config.ts`:

```ts
import { defineProject } from '@liveworkspace/vitest-config';

export default defineProject();
```

Override per workspace when needed (e.g. a DOM environment for React tests):

```ts
import { defineProject } from '@liveworkspace/vitest-config';

export default defineProject({ test: { environment: 'jsdom' } });
```

Add the scripts:

```jsonc
"scripts": {
  "test": "vitest run",
  "test:coverage": "vitest run --coverage && vitest-budgets"
}
```

`vitest-budgets` reruns, without coverage, the test files that import
`@liveworkspace/vitest-config/cpu-time`, themselves or through a shared suite
they call (`budget-imports.js` follows their imports): under coverage `cpuBudgetMs`
(and a growth check's `cpuRatioCeiling` or `cpuGrowthLimitMs`) is
unbounded, so a speed budget is only judged there ([docs/ci.md](../../docs/ci.md),
"Speed budgets"). Extra arguments pass through to `vitest run` (a CI editor
shard adds `--shard=n/3`).

## Exports

- `baseConfig`: the shared Vitest config object.
- `defineProject(overrides?)`: `baseConfig` merged with per-workspace overrides.
- `@liveworkspace/vitest-config/react-cleanup`: a setup file that unmounts every tree React Testing
  Library rendered after each test.
- `@liveworkspace/vitest-config/jsdom-baseline`: a setup file, loaded by `baseConfig` for every workspace,
  that takes out what jsdom 31.2 added and the suites do not expect (`matchMedia`, pointer capture). A
  config that does not build on `defineProject` lists it in its own `setupFiles`.
- `@liveworkspace/vitest-config/cpu-time`: CPU-time measures (`cpuLeastMsOf`, the least of a few runs, for work
  of a few milliseconds), budgets, growth-ratio ceilings and `cpuGrowthRatio` (two sizes sampled in turns, best
  kept) for speed tests.
- `@liveworkspace/vitest-config/route-sweep`: the api Workers' drift test asks about every path their route code
  can tell apart without sending every path: `tracePathReads` records which path segments a request reads,
  `sweepPaths` sends one path of each class, `classOf` and `sampleMembers` hold members against their class.
- `vitest-budgets` (bin): the speed-budget run above.
- `@liveworkspace/vitest-config/inline-script`: `runInlineScript(source, globals)`, which runs an
  inline `<script>`'s source as a browser would, against stub globals.
- `@liveworkspace/vitest-config/sent-request`: `sentJson`, `sentText`, `sentForm` and `sentUrl`,
  which read what a stubbed `fetch` was sent.
- `@liveworkspace/vitest-config/react-compiled`: `reactCompiled()`, the Vite plugin (in `baseConfig`) that runs a
  module imported as `./useThing?compiled` through the React Compiler, for a test of what the editors' build
  memoises. A config that does not build on `defineProject` lists it in its own `plugins`.
- `@liveworkspace/vitest-config/local-paths`: `localPaths()`, the Vite plugin (in `baseConfig`) that rewrites
  `vitest related <files>` and `--coverage.include=<files>` to the package's own paths. Both read a path from the
  package (`src/x.ts`), so a path from the repo root (`packages/x/src/x.ts`) or an absolute one, as an agent in a
  worktree under `.claude/worktrees/` gives them, found no tests and covered 0 files (Work Tracker 2040). The same
  command now works in a worktree and in the main checkout. A config that does not build on `defineProject` lists it
  in its own `plugins`.
- `@liveworkspace/vitest-config/axe`: `axeViolations(options?)`, axe-core over the rendered document in jsdom, as
  `rule: target` strings (empty when clean). It leaves out colour contrast and the whole-page rules a component test
  cannot meet; render the component inside a `<main>` so the "region" rule judges only what the component portals.
