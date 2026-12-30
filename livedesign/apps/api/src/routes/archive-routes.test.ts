import { describeArchiveRoutes } from '@liveworkspace/api-kit/testing/archive-routes-suite';
import { makeTestRouteContext } from './test-route-context';
import { handleDesignIndexRoutes, handleDesignList } from './design-index-routes';

// Archiving for API clients: the suite every product's api runs.
describeArchiveRoutes({
  app: 'livedesign',
  item: 'design',
  handleIndexRoutes: handleDesignIndexRoutes,
  handleList: handleDesignList,
  makeTestRouteContext,
});
