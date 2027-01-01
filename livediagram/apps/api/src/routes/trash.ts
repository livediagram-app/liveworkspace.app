// The Trash, for API clients: @liveworkspace/api-core's routes (routes/trash.ts), bound to this app's index.

import { createTrashRoutes } from '@liveworkspace/api-core/routes/trash';
import { INDEX_APP } from '../index-service';
import { json, noContent, notFound } from '../responses';
import { requireOwner, type RouteContext } from './context';
import { clientFor, refusal } from './index-adapters';

export const handleTrash = createTrashRoutes<RouteContext>({
  app: INDEX_APP,
  noun: 'document',
  // DELETE /api/trash[?team=<id>] empties the personal Trash, or one joined team's, of this app's canvases: the index
  // empties this app's items in the scope, never another's.
  empties: true,
  requireOwner,
  clientFor,
  refusal,
  json,
  noContent: () => noContent(),
  notFound,
});
