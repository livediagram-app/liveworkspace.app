import { describeMoveRoutes } from '@liveworkspace/api-kit/testing/move-routes-suite';
import { makeTestRouteContext } from './test-route-context';
import { handleSiteIndexRoutes } from './site-index-routes';

// Moving for API clients: the suite every product's api runs.
describeMoveRoutes({
  app: 'livesites',
  item: 'site',
  handleIndexRoutes: handleSiteIndexRoutes,
  makeTestRouteContext,
});
