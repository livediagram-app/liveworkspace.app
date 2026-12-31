#!/usr/bin/env node
// E2E stack (docs/specs/003-system-architecture/e2e.md): what the Playwright suite runs against, booted by the stack
// every product shares (scripts/e2e-stack/stack.mjs at the monorepo's root): the real static `apps/editor/out` build
// served with the production rewrites, the API Worker (each person's Durable Object keeps its own SQLite in
// wrangler's local storage), and liveworkspace's index on its own local D1. This file holds only livepeople's settings.
//
// Its ports: E2E_EDITOR_PORT (3802), E2E_API_PORT (9487), E2E_INDEX_PORT (8819), E2E_MARKETING_PORT (3813), each
// wrangler's inspector beside its service.
//
// Switches:
//   E2E_EDITOR_OUT     serve another export of the editor, e.g. the signed-in `.next/out-signed-in` the signed-in
//                      specs run against (`../packages/next-config/scripts/build-signed-in.mjs`).
//   E2E_EDITOR_ONLY=1  serve the static editor only, proxying to the API already listening on E2E_API_PORT.
//
// The stack always acts as the liveworkspace accounts Worker (scripts/e2e-stack/accounts-stand-in.mjs), teams
// included. Test-only: nothing outside this stack trusts its key or its records.

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { inspectorPortOf } from '../../scripts/e2e-stack/inspector-ports.mjs';
import { runE2EStack } from '../../scripts/e2e-stack/stack.mjs';
import { TRUSTED_TYPES_CSP } from '../packages/ui/src/trusted-types-csp.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const EDITOR_PORT = Number(process.env.E2E_EDITOR_PORT ?? 3802);
const API_PORT = Number(process.env.E2E_API_PORT ?? 9487);
const INDEX_PORT = Number(process.env.E2E_INDEX_PORT ?? 8819);

runE2EStack({
  product: 'livepeople',
  root: ROOT,
  appPackage: '@livepeople/editor',
  apiPackage: '@livepeople/api',
  outDir: path.join(ROOT, 'apps', 'editor', process.env.E2E_EDITOR_OUT ?? 'out'),
  csp: TRUSTED_TYPES_CSP,
  ports: {
    editor: EDITOR_PORT,
    api: API_PORT,
    apiInspector: inspectorPortOf(process.env.E2E_API_INSPECTOR_PORT, API_PORT),
    index: INDEX_PORT,
    indexInspector: inspectorPortOf(process.env.E2E_INDEX_INSPECTOR_PORT, INDEX_PORT),
    marketing: Number(process.env.E2E_MARKETING_PORT ?? 3813),
  },
  apiResource: 'https://e2e.livepeople.test/api',
  clientId: 'e2e-livepeople',
  accountsRecords: true,
  placeholders: ['/person'],
  workspace: { paths: ['/explorer', '/community'] },
  editorOnly: process.env.E2E_EDITOR_ONLY === '1',
  apiVars: [
    `AUTH_ORIGIN:http://localhost:${EDITOR_PORT}`,
    `APP_BASE_URL:http://localhost:${EDITOR_PORT}`,
  ],
});
