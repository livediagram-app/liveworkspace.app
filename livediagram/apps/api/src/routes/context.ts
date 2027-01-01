// The per-request context the route handlers share, and who a request is from and what it may do with a document
// (docs/specs/013-workspace/share-roles.md). The context's fields and every gate are @liveworkspace/api-core's
// (routes/access.ts); this binds them to this api's answers and to what is its own.

import {
  createItemAccess,
  type ItemRouteContext,
  type WorkbenchSessionContext,
} from '@liveworkspace/api-core/routes/access';
import type { WorkbenchReach } from '../auth/workbench-session';
import { badRequest, forbidden, missingAuth, notFound } from '../responses';
import type { Env, DocumentEnv } from '../types';

// A link visitor's share code (X-Share-Code) and its password (X-Share-Password), as @liveworkspace/index-app
// reads them.
export { shareAccessOf } from '@liveworkspace/index-app';
export { COMMUNITY_CONTENT, readOptionalBody } from '@liveworkspace/api-core/routes/access';

// A workbench session as the choke point resolved it (blueprint "A request bearing lvw_", "The choke point by
// scope"): one document in the document scope, the workspace (from an optional folder) in the workspace scope.
export type WorkbenchContext = WorkbenchSessionContext & WorkbenchReach;

export type RouteContext = ItemRouteContext<Env> & {
  // The presenting workbench session (docs/specs/013-workspace/workbench-embeds.md), or null for every other
  // caller. Under one, `accountUserId` and `token` are null and `resolveOwner()` is the owner: a person's editor on
  // one document, never a token and never an administrator. Optional so unit tests can leave it out.
  workbench?: WorkbenchContext | null;
};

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
  workbenchOf: (ctx: RouteContext) => ctx.workbench ?? null,
  siteLinkIsContentOnly: true,
  narrow: (_ctx, held) => held,
  logId: 'documentId',
  responses: { notFound, forbidden, missingAuth, badRequest },
});
