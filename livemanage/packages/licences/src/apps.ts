import type { LicenceApp } from '@liveworkspace/licences/tables';

// Every deployed app, in the order the page lists them. product.test.ts fails when
// a directory in apps/ is missing here.
export const LICENCE_APPS: readonly LicenceApp[] = [
  { id: 'editor', label: 'Editor', side: 'browser', bundler: 'next' },
  { id: 'marketing', label: 'Website', side: 'browser', bundler: 'next' },
  { id: 'api', label: 'API', side: 'server', bundler: 'worker' },
  { id: 'router', label: 'Router', side: 'server', bundler: 'worker' },
];

// The CLI's package carries its own notices (dist/THIRD_PARTY_LICENSES), so the page leaves it out.
export const DISTRIBUTED_APPS: readonly string[] = ['cli'];

// apps/mcp runs inside the one MCP (liveworkspace/apps/mcp), so liveworkspace.app/licences lists what it ships.
export const BUNDLED_ELSEWHERE: readonly string[] = ['mcp'];
