import { existsSync } from 'node:fs';
import {
  INTER_WORK,
  LUCIDE_WORK,
  type LicenceApp,
  type LicencesProduct,
} from '@liveworkspace/licences/tables';

const productRoot = new URL('../../../../', import.meta.url);

const APPS: readonly LicenceApp[] = [
  { id: 'editor', label: 'Editor', side: 'browser', bundler: 'next' },
  { id: 'marketing', label: 'Website', side: 'browser', bundler: 'next' },
  { id: 'api', label: 'API', side: 'server', bundler: 'worker' },
  { id: 'router', label: 'Router', side: 'server', bundler: 'worker' },
];
const has = (id: string) => existsSync(new URL(`apps/${id}/package.json`, productRoot));

// What /licences is generated from: every app that is built here, and the works a bundler can't see into. The CLI
// carries its own notices, and the MCP package is listed by the one MCP that runs it.
export const LICENCES: LicencesProduct = {
  productRoot,
  apps: APPS.filter((app) => has(app.id)),
  distributed: ['cli'].filter(has),
  bundledElsewhere: ['mcp'].filter(has),
  overrides: [],
  embedded: [INTER_WORK, LUCIDE_WORK],
};
