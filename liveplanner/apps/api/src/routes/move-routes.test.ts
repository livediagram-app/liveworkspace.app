import { describeMoveRoutes } from '@liveworkspace/api-kit/testing/move-routes-suite';
import { makeTestRouteContext } from './test-route-context';
import { handleProjectIndexRoutes } from './project-index-routes';

// Moving for API clients: the suite every product's api runs.
describeMoveRoutes({
  app: 'liveplanner',
  item: 'project',
  handleIndexRoutes: handleProjectIndexRoutes,
  makeTestRouteContext,
});
