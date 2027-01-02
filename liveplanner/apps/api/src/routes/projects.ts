// /api/projects: a plan's content and what it knows of itself (name, owner, provenance), its tabs, comments,
// cards, sheets and forms, and the realtime room. Where a plan is filed, who may open it, its sharing and its
// Trash are the index's (liveworkspace/docs/specs/004-index/one-explorer.md); the doors an API client still calls for those are
// answered from it (project-index-routes.ts).

import { teamsWithGrant } from '@liveworkspace/api-kit/redact-item';
import {
  createItemDoors,
  createItemStart,
  createItemTabs,
} from '@liveworkspace/api-core/routes/item-doors';
import { AGENT_HEADERS } from '../changesets/front-door';
import { tabKindOf } from '@liveplanner/project';
import { itemTabsRequest } from '@liveworkspace/index-app';
import { capStoredName } from '@liveworkspace/api-kit/stored-name';
import { indexIntentOf, readCreationIntent } from '@liveplanner/api-schema';
import { getProject, readReorderEntries, reorderTabs } from '../db';
import { badRequest, CORS_HEADERS, forbidden, json, notFound, projectTrashed } from '../responses';
import {
  redactProjectForCommunity,
  redactProjectForReader,
  redactProjectForScope,
} from '../redact-project';
import { handleCommunityOwnerRoutes } from './community-owner-routes';
import { readSpaceCommunityState } from '../plan-room/community-post';
import { answerOverview, parseViewQuery } from './project-views-route';
import { handleProjectSharedTabs } from './project-shared-tabs-route';
import { relayProjectRename } from '../room-client';
import { handleProjectRoomRoutes } from './project-room-routes';
import { handleProjectSubresources } from './project-subresource-routes';
import { handleProjectFile } from './project-file-route';
import { seedIntentOf } from './project-seed';
import type { ProjectDTO } from '../types';
import { notifyMilestone } from '../email/notifications';
import { initPlan, readPlanMeta, readPlanTabs, renamePlan } from '../plan-room/plan-content';
import { identityOf } from '../plan-room/plan-route';
import { planRoom } from '../plan-client';
import { indexFor, indexService } from '../index-service';
import { handleProjectIndexRoutes, handleProjectList } from './project-index-routes';
import { resolvePlanGrant } from './plan-grant';
import {
  COMMUNITY_CONTENT,
  gateEdit,
  gateGrant,
  grantCallerOf,
  missingProject,
  requireOwner,
  type PlanRouteContext,
  type RouteContext,
  readBody,
} from './context';
import { intentRejected, createProject } from './project-create';

// /api/projects in the worker: @liveworkspace/api-core's (routes/item-doors.ts), which settles who asks and hands the
// request to the plan's own Durable Object.
export const handleProjects = createItemDoors({
  collection: 'projects',
  noun: 'project',
  responses: { json, badRequest, notFound },
  isInItem: (ctx: RouteContext): ctx is PlanRouteContext => 'PLAN_DB' in ctx.env,
  answerInItem: (ctx: PlanRouteContext) => handlePlanRequest(ctx),
  handleList: (ctx) => handleProjectList(ctx),
  doors: [(ctx) => handleProjectIndexRoutes(ctx), (ctx) => handleProjectRoomRoutes(ctx)],
  requireOwner,
  readBody,
  indexService,
  indexFor,
  grantCallerOf,
  resolveGrant: resolvePlanGrant,
  agentHeaders: AGENT_HEADERS,
  route: (ctx, projectId) => planRoom(ctx.env, projectId).route(ctx.request, identityOf(ctx)),
  renamesAtIndex: (ctx) => !!(ctx.token || ctx.workbench),
  intentOf: (body, projectId) => {
    const given = body.intent === undefined ? null : readCreationIntent(body.intent);
    if (given && !given.ok) return intentRejected();
    return indexIntentOf(given ? given.intent : seedIntentOf(body.tabs, projectId));
  },
});

// A plan the index knows that nothing has started yet starts on its first read, as the owner the grant names.
const startedProject = createItemStart<PlanRouteContext, ProjectDTO>({
  collection: 'projects',
  idKey: 'projectId',
  getItem: (...args) => getProject(...args),
  init: (env, projectId, started) =>
    initPlan(env, projectId, {
      ...started,
      source: null,
      opensIn: null,
      tabKind: null,
      templateFamily: null,
    }),
  // A visitor, signed in or not, is never recorded as the owner.
  startsAsLinkPerson: false,
  notifyMilestone: (...args) => notifyMilestone(...args),
});

// The plan's tabs alone, for the Share dialog's tab picker on liveworkspace.app.
const projectTabs = createItemTabs<PlanRouteContext>({
  gateGrant,
  passes: COMMUNITY_CONTENT,
  readTabs: async (env, projectId) =>
    (await readPlanTabs(env, projectId)).map((r) => ({
      id: r.id,
      name: r.name,
      kind: tabKindOf({ kind: r.kind ?? undefined }),
    })),
  isStarted: async (env, projectId) => (await readPlanMeta(env, projectId)) !== null,
  notFound,
  corsHeaders: CORS_HEADERS,
});

// Everything about one plan, inside its Durable Object (plan-room/plan-route.ts).
export async function handlePlanRequest(ctx: PlanRouteContext): Promise<Response> {
  const { request, env, segments } = ctx;
  if (segments[1] !== 'projects') return notFound();
  // A plan in the Trash answers its owner and team 410 `project_trashed`, as the index's grant says (or its room, for a
  // grant from before the trash: Work Tracker 1323; docs/specs/013-workspace/trash.md).
  if (ctx.grant?.trashed && segments.length >= 3) return projectTrashed();
  if (segments.length === 2) {
    if (request.method === 'POST') return createProject(ctx);
  }

  // /api/projects/<id>/tabs
  const tabsOf = itemTabsRequest(request.method, segments, 'projects');
  if (tabsOf) return projectTabs(ctx, tabsOf);

  // /api/projects/<id>
  if (segments.length === 3) {
    const id = segments[2]!;
    if (request.method === 'GET') {
      // Read access is the grant's (docs/specs/013-workspace/share-roles.md): a miss is 404, never 403, so a
      // guessed id can't probe existence.
      const view = parseViewQuery(new URL(request.url), 'project');
      if (view instanceof Response) return view;
      const grant = await gateGrant(ctx, id, null, null, COMMUNITY_CONTENT);
      if (!grant) return notFound();
      const d = await startedProject(ctx, id);
      if (!d) return missingProject(ctx, id);
      // Redacted for every non-owner (redact-project.ts); a Community visitor sees the post's redactions
      // (docs/specs/025-community/community.md "Viewing a post's plan"); a tab-scoped visitor
      // (docs/specs/013-workspace/tab-scoped-share-links.md) sees the other tabs locked.
      const caller = ctx.resolveOwner();
      const reader = redactProjectForReader(d, caller, teamsWithGrant(ctx.teams, ctx.grant));
      // Its space's own read carries the post's state, for the header's Public badge after a reload.
      const seen =
        caller !== null && grant.shareCode === null
          ? { ...reader, communityState: await readSpaceCommunityState(ctx.env) }
          : reader;
      const liveDoc = redactProjectForScope(
        grant.community ? redactProjectForCommunity(reader) : seen,
        grant.tabScope,
      );
      // The overview view (docs/specs/024-agents/project-views.md), after the same gate and scope.
      if (view) return answerOverview(ctx, view, liveDoc, grant.tabScope, grant.community);
      return json({ project: liveDoc });
    }
    if (request.method === 'PUT') {
      // Body: { name?, tabIds?, tabs? }: name renames the plan here (the index's title is the editor's own call,
      // or the worker's for an API client); `tabs` (preferred, docs/specs/006-project/tab-folders.md) reorders
      // and sets each tab's folder; `tabIds` is the legacy folder-less shape. All optional.
      const read = await readBody(ctx);
      if (read instanceof Response) return read;
      const body = read as { name?: string; tabIds?: unknown; tabs?: unknown };
      const owner = requireOwner(ctx);
      if (owner instanceof Response) return owner;
      if (!(await gateEdit(ctx, id))) return (await gateGrant(ctx, id)) ? forbidden() : notFound();
      const existing = await startedProject(ctx, id);
      if (!existing) return missingProject(ctx, id);
      const order = Array.isArray(body.tabs)
        ? readReorderEntries(body.tabs)
        : Array.isArray(body.tabIds)
          ? readReorderEntries(body.tabIds)
          : undefined;
      if (order === null) return badRequest('invalid tabs');
      // A rename meets the name cap (docs/specs/006-project/name-length.md); a
      // name echoed back unchanged (a reorder) is kept even if it predates it.
      const name =
        typeof body.name === 'string'
          ? capStoredName(body.name, existing.name, 'project')
          : existing.name;
      if (!name) return badRequest('missing name');
      await renamePlan(env, id, name, Date.now());
      if (order) await reorderTabs(env, id, order);
      const liveDoc = await getProject(env, id);
      // An agent's rename reaches the open editors (docs/specs/024-agents/agent-changesets.md "Whole-tab saves and tab
      // renames"); an editor sends its own rename to the room itself.
      // An agent's tab order and folders (the MCP's change_tabs, tab-folders.md "Agents") reach them the same way.
      if (ctx.token && liveDoc && (name !== existing.name || order))
        ctx.waitUntil?.(relayProjectRename(env, id, liveDoc.name, liveDoc.tabs));
      return json({
        project: liveDoc
          ? redactProjectForReader(liveDoc, owner, teamsWithGrant(ctx.teams, ctx.grant))
          : liveDoc,
      });
    }
  }

  // /api/projects/<id>/shared-tabs — what taking the plan offline leaves behind in other
  // plans (docs/specs/006-project/tab-project-many-to-many.md).
  {
    const sharedTabsResp = await handleProjectSharedTabs(ctx);
    if (sharedTabsResp) return sharedTabsResp;
  }

  // /api/projects/<id>/community: publish to, edit in or remove from Community
  // (docs/specs/025-community/community.md "Publishing").
  {
    const communityResp = await handleCommunityOwnerRoutes(ctx);
    if (communityResp) return communityResp;
  }

  // /api/projects/<id>/file: the plan's .liveplanner file, and a new plan from one (project-file-route.ts).
  {
    const fileResp = await handleProjectFile(ctx);
    if (fileResp) return fileResp;
  }

  const subResp = await handleProjectSubresources(ctx);
  if (subResp) return subResp;

  return notFound();
}
