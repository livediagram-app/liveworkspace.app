// The per-request context the route handlers share, and who a request is from and what it may do with a document
// (docs/specs/013-workspace/share-roles.md). The context's fields and every gate are @liveworkspace/api-core's
// (routes/access.ts); this binds them to this api's answers and to what is its own.

import {
  createItemAccess,
  type ItemAccess,
  type ItemRouteContext,
  type WorkbenchSessionContext,
} from '@liveworkspace/api-core/routes/access';
import { agentScopesFor, lowerLevel, type AgentScope } from '@liveknowledge/api-schema';
import type { WorkbenchReach } from '../auth/workbench-session';
import { badRequest, forbidden, missingAuth, notFound } from '../responses';
import type { Env, DocumentEnv, ShareRole } from '../types';

// A link visitor's share code (X-Share-Code) and its password (X-Share-Password), as @liveworkspace/index-app
// reads them.
export { shareAccessOf } from '@liveworkspace/index-app';
export { COMMUNITY_CONTENT, readOptionalBody } from '@liveworkspace/api-core/routes/access';

// A workbench session as the choke point resolved it (blueprint "A request bearing lvw_", "The choke point by
// scope"): one document in the document scope, the workspace (from an optional folder) in the workspace scope.
export type WorkbenchContext = WorkbenchSessionContext & WorkbenchReach;

export type RouteContext = ItemRouteContext<Env> & {
  // A rule's step from another app writing here as its author (document-room/automations/cross-app-door.ts): the rule
  // and the item it came from. Only the room sets it. Optional so unit tests can leave it out.
  automation?: { rule: string; from: string } | null;
  // The presenting workbench session (docs/specs/013-workspace/workbench-embeds.md), or null for every other
  // caller. Under one, `accountUserId` and `token` are null and `resolveOwner()` is the owner: a person's editor on
  // one document, never a token and never an administrator. Optional so unit tests can leave it out.
  workbench?: WorkbenchContext | null;
  // An API token's kind (knowledge/agent-access.ts), settled inside the document's room before its routes run: with
  // its person's role it gives the token's scopes, which cap that role (grantOn). Nothing is granted per token.
  // Unset for a person and outside a document's own routes.
  agent?: { readOnly: boolean } | null;
};

// A RouteContext inside a document's Durable Object (document-room/document-route.ts): its env reaches the document's content.
export type DocumentRouteContext = RouteContext & { env: DocumentEnv };

// An API token holds its person's level narrowed by its scopes, which come from its kind and that level alone
// (docs/specs/024-agents/knowledgebase-for-agents.md "Share roles"): `role` is the narrowed one every gate reads, `personRole` the person's own, and `scopes` what the
// token holds here (null for a person).
export type DocumentAccess = ItemAccess & {
  personRole: ShareRole;
  scopes: AgentScope[] | null;
};

/** The level a token acts at: its person's with `write`, a Participant's at most with `suggest`, a Viewer's with
 *  `read` alone. */
function roleUnderScopes(role: ShareRole, scopes: readonly AgentScope[]): ShareRole {
  if (scopes.includes('write')) return role;
  return scopes.includes('suggest') ? lowerLevel(role, 'participate') : 'view';
}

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
  deniedParticipate,
  readBody,
} = createItemAccess({
  workbenchOf: (ctx: RouteContext) => ctx.workbench ?? null,
  siteLinkIsContentOnly: true,
  narrow: (ctx, held): DocumentAccess => {
    const personRole = held.role;
    const scopes = ctx.agent
      ? agentScopesFor({ readOnly: ctx.agent.readOnly, role: personRole })
      : null;
    return {
      ...held,
      role: scopes ? roleUnderScopes(personRole, scopes) : personRole,
      personRole,
      scopes,
    };
  },
  logId: 'documentId',
  responses: { notFound, forbidden, missingAuth, badRequest },
});

/** Whether a grant writes a knowledgebase's pages (docs/specs/030-knowledgebase/knowledgebases-and-pages.md "Share
 *  roles"): an Editor, or a Participant in person, who is an Editor minus the Review Period, the Knowledgebase
 *  Style and automations. A token keeps its scopes' bound (docs/specs/024-agents/knowledgebase-for-agents.md): a
 *  Participant's token acts at `participate` and writes nothing; an Editor's writes as far as AI Editing allows. */
export function writesPages(grant: Pick<DocumentAccess, 'role' | 'scopes'>): boolean {
  return grant.role === 'edit' || (grant.role === 'participate' && grant.scopes === null);
}

/** Who changes the knowledgebase's labels and the labels a page carries (page-surface.md "Page labels";
 *  knowledgebase-for-agents.md "Labels for agents"): an Editor or a Participant, in person or through a full token,
 *  since a label changes no page's writing (`suggest` is enough, at every AI Editing level). A Viewer, a Viewer's
 *  token and a read-only one are not. */
export function labelsPages(grant: Pick<DocumentAccess, 'role'>): boolean {
  return grant.role === 'edit' || grant.role === 'participate';
}

// The page-writing gate: every write to a page, the page tree and the page's knowledge. An Editor's alone are the
// knowledgebase's settings and style, and sharing, which keep `gateEdit` or read `role === 'edit'`.
export async function gateWrite(
  ctx: RouteContext,
  documentId: string,
  _documentOwnerId?: string,
  _documentTeamId?: string | null,
  tabId?: string,
): Promise<boolean> {
  const grant = grantOn(ctx, documentId);
  if (!grant || !writesPages(grant)) return false;
  return grant.tabScope === null || grant.tabScope === tabId;
}
