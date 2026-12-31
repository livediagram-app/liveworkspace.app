import { defineConfig, devices } from '@playwright/test';

// livepeople's end-to-end specs (docs/specs/003-system-architecture/e2e.md): Chromium, against the real build and
// API Worker booted by scripts/e2e-stack.mjs, or a stack already running.
//   pnpm test:e2e            signed out, on the plain build (`pnpm build`)
//   pnpm test:e2e:signed-in  signed in, on `pnpm build:signed-in`, with ports of its own
const isCI = !!process.env.CI;
const signedIn = process.env.E2E_SIGNED_IN === '1';
const SIGNED_IN_PORTS = { editor: '3815', api: '9488', index: '8820', marketing: '3816' };
const BASE_URL =
  process.env.E2E_BASE_URL ??
  `http://localhost:${signedIn ? SIGNED_IN_PORTS.editor : (process.env.E2E_EDITOR_PORT ?? '3802')}`;
const run = signedIn ? '-signed-in' : '';

export default defineConfig({
  testDir: './e2e',
  testMatch: /\.spec\.ts$/,
  outputDir: `test-results${run}`,
  timeout: 30_000,
  expect: { timeout: 10_000 },
  // Every spec makes its own account and person, so they run side by side.
  fullyParallel: true,
  workers: isCI ? 4 : undefined,
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  reporter: isCI
    ? [['github'], ['list'], ['html', { open: 'never', outputFolder: `playwright-report${run}` }]]
    : [['list']],
  use: { baseURL: BASE_URL, trace: isCI ? 'retain-on-first-failure' : 'on-first-retry' },
  projects: signedIn
    ? [
        {
          name: 'signed-in',
          use: { ...devices['Desktop Chrome'] },
          testMatch: /signed-in\/.*\.spec\.ts/,
        },
      ]
    : [{ name: 'chromium', use: { ...devices['Desktop Chrome'] }, testIgnore: /signed-in\// }],
  ...(process.env.E2E_BASE_URL
    ? {}
    : {
        webServer: {
          command: 'node ../../scripts/e2e-stack.mjs',
          url: BASE_URL,
          reuseExistingServer: !isCI,
          timeout: 180_000,
          stdout: 'pipe' as const,
          stderr: 'pipe' as const,
          env: signedIn
            ? {
                E2E_EDITOR_OUT: '.next/out-signed-in',
                E2E_WORKSPACE_SITE_OUT: '.next/out-e2e',
                E2E_EDITOR_PORT: SIGNED_IN_PORTS.editor,
                E2E_API_PORT: SIGNED_IN_PORTS.api,
                E2E_INDEX_PORT: SIGNED_IN_PORTS.index,
                E2E_MARKETING_PORT: SIGNED_IN_PORTS.marketing,
              }
            : {},
        },
      }),
});
