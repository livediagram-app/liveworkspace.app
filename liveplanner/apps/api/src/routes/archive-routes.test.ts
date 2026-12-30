import { describeArchiveRoutes } from '@liveworkspace/api-kit/testing/archive-routes-suite';
import { makeTestRouteContext } from './test-route-context';
import { handleProjectIndexRoutes, handleProjectList } from './project-index-routes';

// Archiving for API clients: the suite every product's api runs.
describeArchiveRoutes({
  app: 'liveplanner',
  item: 'project',
  handleIndexRoutes: handleProjectIndexRoutes,
  handleList: handleProjectList,
  makeTestRouteContext,
});
