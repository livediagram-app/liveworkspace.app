// Where the extension talks to (extension.md "What it may reach"): production's sites, or the local port blocks in a
// development build (`--mode development`), from @liveworkspace/sites so the two never drift.
import { APP_ITEMS, LOCAL_PORTS, type AppName, type SiteId } from '@liveworkspace/sites';

export type Environment = 'production' | 'development';

export const ENVIRONMENT: Environment =
  import.meta.env?.MODE === 'development' ? 'development' : 'production';

/** A site's origin in this build: `https://www.<site>` in production, its router's port locally. */
export function siteOrigin(site: SiteId, environment: Environment = ENVIRONMENT): string {
  return environment === 'development'
    ? `http://localhost:${LOCAL_PORTS[site]}`
    : `https://www.${site}`;
}

export const workspaceOrigin = (environment: Environment = ENVIRONMENT) =>
  siteOrigin('liveworkspace.app', environment);

export const appOrigin = (app: AppName, environment: Environment = ENVIRONMENT) =>
  siteOrigin(APP_ITEMS[app].site, environment);

/** The index's API, on liveworkspace.app (one-explorer-contracts.md). */
export const indexBase = (environment: Environment = ENVIRONMENT) =>
  `${workspaceOrigin(environment)}/api/index`;

/** The liveworkspace Explorer, where the logo leads from every page of the extension. */
export const explorerUrl = (environment: Environment = ENVIRONMENT) =>
  `${workspaceOrigin(environment)}/explorer`;
