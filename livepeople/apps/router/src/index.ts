// livepeople's router: the one every app runs (@liveworkspace/sites/app-router), bound to this app's name, its editor's
// routes, its help categories and what else is its own.

import { LIVE_ROUTE_SEGMENTS, SIGNED_IN_HINT_COOKIE } from '@livepeople/api-schema';
import { routeCommunity } from '@liveworkspace/community-site/router';
import { siteOfApp } from '@liveworkspace/sites';
import {
  type AppRouterEnv,
  createAppRouter,
  telemetryRedirectTo,
} from '@liveworkspace/sites/app-router';
import { TELEMETRY_DASHBOARD_URL } from '@liveworkspace/telemetry';
import { noEmbed } from './no-embed';

export interface Env extends AppRouterEnv {
  // The editor Worker: a service binding in production, an origin in local dev.
  EDITOR?: Fetcher;
  EDITOR_ORIGIN?: string;
  // The central telemetry dashboard /telemetry redirects to (liveworkspace/docs/specs/008-telemetry/telemetry.md): unset means
  // production's, staging and local dev name their own.
  TELEMETRY_DASHBOARD_URL?: string;
}

type RouterConfig = Parameters<
  typeof createAppRouter<Env, Parameters<typeof routeCommunity>[1]['site']>
>[0];

/** The router with its oEmbed step given, so the dispatch tests every app shares can run against it. */
export const createRouter = (oembed: RouterConfig['oembed']) =>
  createAppRouter<Env, Parameters<typeof routeCommunity>[1]['site']>({
    app: 'livepeople',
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
      'palette',
      'policies',
      'privacy-and-security',
      'search-panel',
      'selection-modes',
      'supported-devices',
      'tabs',
      'tips-and-tricks',
      'tools',
      'troubleshooting',
      'user-interface',
    ],
    editorBinding: (env) => env.EDITOR,
    editorOrigin: (env) => env.EDITOR_ORIGIN,
    oembed,
    routeCommunity,
    // Only our own blank templates can be here, never a person (livepeople/docs/specs/013-workspace/privacy.md).
    communitySite: {
      app: 'livepeople.app',
      siteUrl: siteOfApp('livepeople').url,
      product: 'livepeople',
      nouns: 'templates',
    },
    telemetryRedirect: (env) =>
      telemetryRedirectTo(env.TELEMETRY_DASHBOARD_URL || TELEMETRY_DASHBOARD_URL, 'livepeople.app'),
  });

export default createRouter(noEmbed) satisfies ExportedHandler<Env>;
