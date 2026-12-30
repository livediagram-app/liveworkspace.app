import { describeArchiveRoutes } from '@liveworkspace/api-kit/testing/archive-routes-suite';
import { makeTestRouteContext } from './test-route-context';
import { handleDocumentIndexRoutes, handleDocumentList } from './document-index-routes';

// Archiving for API clients: the suite every product's api runs.
describeArchiveRoutes({
  app: 'livedocuments',
  item: 'document',
  handleIndexRoutes: handleDocumentIndexRoutes,
  handleList: handleDocumentList,
  makeTestRouteContext,
});
