// livesites's router (docs/specs/016-platform/router-app.md): the one every app runs (@liveworkspace/sites/app-router),
// bound to this app's name, its editor's routes, its help categories and what else is its own.

import { LIVE_ROUTE_SEGMENTS, SIGNED_IN_HINT_COOKIE } from '@livesites/api-schema';
import { routeCommunity } from '@liveworkspace/community-site/router';
import { createOEmbed } from '@liveworkspace/media/oembed';
import { siteOfApp } from '@liveworkspace/sites';
import {
  type AppRouterEnv,
  createAppRouter,
  telemetryRedirectTo,
} from '@liveworkspace/sites/app-router';
import { TELEMETRY_DASHBOARD_URL } from '@liveworkspace/telemetry';
import { type HostEnv, routeToHost } from './published-sites';

export interface Env extends AppRouterEnv, HostEnv {
  // The editor Worker: a service binding in production, an origin in local dev.
  LIVE?: Fetcher;
  LIVE_ORIGIN?: string;
  // The central telemetry dashboard /telemetry redirects to (liveworkspace/docs/specs/008-telemetry/telemetry.md): unset means
  // production's, staging and local dev name their own.
  TELEMETRY_DASHBOARD_URL?: string;
}

export default createAppRouter<Env, Parameters<typeof routeCommunity>[1]['site']>({
  app: 'livesites',
  liveRouteSegments: LIVE_ROUTE_SEGMENTS,
  signedInCookie: SIGNED_IN_HINT_COOKIE,
  // Pinned to the help registry's own categories by index.test.ts.
  helpCategorySegments: [
    'about',
    'account-and-data',
    'canvas',
    'collaboration',
    'contact',
    'developers',
    'getting-started',
    'pages',
    'palette',
    'policies',
    'privacy-and-security',
    'publishing',
    'search-panel',
    'selection-modes',
    'site',
    'supported-devices',
    'tabs',
    'tips-and-tricks',
    'tools',
    'troubleshooting',
    'user-interface',
  ],
  editorBinding: (env) => env.LIVE,
  editorOrigin: (env) => env.LIVE_ORIGIN,
  // Published sites' free addresses, `/live/<name>` (router-app.md "Published sites"), ahead of the editor's `/live/*`.
  ownRoutes: routeToHost,
  oembed: createOEmbed({ app: 'livesites', untitled: 'Untitled site' }),
  routeCommunity,
  communitySite: {
    app: 'livesites.app',
    siteUrl: siteOfApp('livesites').url,
    product: 'livesites',
    nouns: 'sites',
  },
  telemetryRedirect: (env) =>
    telemetryRedirectTo(env.TELEMETRY_DASHBOARD_URL || TELEMETRY_DASHBOARD_URL, 'livesites.app'),
}) satisfies ExportedHandler<Env>;
