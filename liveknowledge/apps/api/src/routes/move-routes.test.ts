import { describeMoveRoutes } from '@liveworkspace/api-kit/testing/move-routes-suite';
import { makeTestRouteContext } from './test-route-context';
import { handleDocumentIndexRoutes } from './document-index-routes';

// Moving for API clients: the suite every product's api runs.
describeMoveRoutes({
  app: 'liveknowledge',
  item: 'document',
  handleIndexRoutes: handleDocumentIndexRoutes,
  makeTestRouteContext,
});
