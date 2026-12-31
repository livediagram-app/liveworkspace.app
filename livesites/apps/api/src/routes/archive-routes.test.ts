import { describeArchiveRoutes } from '@liveworkspace/api-kit/testing/archive-routes-suite';
import { makeTestRouteContext } from './test-route-context';
import { handleSiteIndexRoutes, handleSiteList } from './site-index-routes';

// Archiving for API clients: the suite every product's api runs.
describeArchiveRoutes({
  app: 'livesites',
  item: 'site',
  handleIndexRoutes: handleSiteIndexRoutes,
  handleList: handleSiteList,
  makeTestRouteContext,
});
