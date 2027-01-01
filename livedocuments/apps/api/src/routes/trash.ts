// The Trash, for API clients: @liveworkspace/api-core's routes (routes/trash.ts), bound to this app's index.

import { createTrashRoutes } from '@liveworkspace/api-core/routes/trash';
import { INDEX_APP } from '../index-service';
import { json, noContent, notFound } from '../responses';
import { requireOwner, type RouteContext } from './context';
import { clientFor, refusal } from './index-adapters';

export const handleTrash = createTrashRoutes<RouteContext>({
  app: INDEX_APP,
  noun: 'document',
  empties: false,
  requireOwner,
  clientFor,
  refusal,
  json,
  noContent: () => noContent(),
  notFound,
});
