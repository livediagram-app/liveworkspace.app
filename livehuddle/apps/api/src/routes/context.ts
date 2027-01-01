// The per-request context the route handlers share, and who a request is from and what it may do with a document
// (docs/specs/013-workspace/share-roles.md). The context's fields and every gate are @liveworkspace/api-core's
// (routes/access.ts); this binds them to this api's answers and to what is its own.

import { createItemAccess, type ItemRouteContext } from '@liveworkspace/api-core/routes/access';
import { badRequest, forbidden, missingAuth, notFound } from '../responses';
import type { Env, DocumentEnv } from '../types';

// A link visitor's share code (X-Share-Code) and its password (X-Share-Password), as @liveworkspace/index-app
// reads them.
export { shareAccessOf } from '@liveworkspace/index-app';
export { COMMUNITY_CONTENT, readOptionalBody } from '@liveworkspace/api-core/routes/access';

export type RouteContext = ItemRouteContext<Env>;

// A RouteContext inside a document's Durable Object (document-room/document-route.ts): its env reaches the document's content.
export type DocumentRouteContext = RouteContext & { env: DocumentEnv };

export const {
  grantCallerOf,
  grantOn,
  gateRead,
  gateParticipate,
  gateEdit,
  gateGrant,
  isMemberOfItemSpace: isMemberOfDocumentSpace,
  requireOwner,
  missingItem: missingDocument,
  deniedOnTab,
  deniedEdit,
  deniedParticipate,
  readBody,
} = createItemAccess({
  // This app opens in no workbench.
  workbenchOf: (_ctx: RouteContext) => null,
  // A website's link to this item opens at the level the index gives it.
  siteLinkIsContentOnly: false,
  narrow: (_ctx, held) => held,
  logId: 'documentId',
  responses: { notFound, forbidden, missingAuth, badRequest },
});
