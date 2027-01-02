// /api/designs: a design's content and what it knows of itself (name, owner, provenance), its tabs, comments,
// cards, sheets and forms, and the realtime room. Where a design is filed, who may open it, its sharing and its
// Trash are the index's (liveworkspace/docs/specs/004-index/one-explorer.md); the doors an API client still calls for those are
// answered from it (design-index-routes.ts).

import {
  createItemDoors,
  createItemStart,
  createItemTabs,
} from '@liveworkspace/api-core/routes/item-doors';
import { teamsWithGrant, withSpaceTold } from '@liveworkspace/api-kit/redact-item';
import { AGENT_HEADERS } from '../changesets/front-door';
import type { Tab } from '@livedesign/design';
import { isValidTab, migrateIncomingTab } from '@livedesign/design';
import { itemTabsRequest } from '@liveworkspace/index-app';
import { capStoredName } from '@liveworkspace/api-kit/stored-name';
import { MAX_TAB_BYTES, TabTooLargeError, logTabRefused, tabDataBytes } from '../limits';
import {
  INTENT_INVALID,
  MARK_USED_INVALID,
  creationIntentOf,
  readCreationIntent,
  readMarkUsed,
  type CreationIntent,
} from '@livedesign/api-schema';
import { getDesign, readReorderEntries, reorderTabs, seedTabs } from '../db';
import {
  badRequest,
  CORS_HEADERS,
  designTrashed,
  forbidden,
  json,
  notFound,
  payloadTooLarge,
} from '../responses';
import { designDates, isDesignSource } from '@livedesign/api-schema';
import {
  redactDesignForCommunity,
  redactDesignForReader,
  redactDesignForScope,
} from '../redact-design';
import { handleCommunityOwnerRoutes } from './community-owner-routes';
import { answerOverview, parseViewQuery } from './design-views-route';
import { handleDesignSharedTabs } from './design-shared-tabs-route';
import { relayDesignRename } from '../room-client';
import { handleDesignRoomRoutes } from './design-room-routes';
import { handleDesignSubresources } from './design-subresource-routes';
import { compileSeededTabs } from './design-seed';
import type { DesignDTO } from '../types';
import { notifyMilestone } from '../email/notifications';
import {
  initDesign,
  readDesignMeta,
  readDesignTabs,
  renameDesign,
} from '../design-room/design-content';
import { identityOf } from '../design-room/design-route';
import { readSpaceCommunityState } from '../design-room/community-post';
import { designRoom } from '../design-client';
import { indexFor, indexService } from '../index-service';
import { handleDesignIndexRoutes, handleDesignList } from './design-index-routes';
import { resolveDesignGrant } from './design-grant';
import {
  COMMUNITY_CONTENT,
  gateEdit,
  gateGrant,
  grantCallerOf,
  missingDesign,
  requireOwner,
  type DesignRouteContext,
  type RouteContext,
  readBody,
} from './context';

function intentRejected(): Response {
  return json({ error: INTENT_INVALID }, { status: 400 });
}

// The intent a create's seeded tabs supply when its first tab is given as a template (design-seed.ts), read without
// compiling it.
function seededIntentOf(tabs: unknown): CreationIntent | null {
  if (!Array.isArray(tabs)) return null;
  const first: unknown = tabs[0];
  if (typeof first !== 'object' || first === null) return null;
  const tab = first as { template?: unknown; elements?: unknown };
  return tab.template !== undefined && tab.elements === undefined
    ? creationIntentOf(undefined)
    : null;
}

// /api/designs in the worker: @liveworkspace/api-core's (routes/item-doors.ts), which settles who asks and hands the
// request to the design's own Durable Object.
export const handleDesigns = createItemDoors({
  collection: 'designs',
  noun: 'design',
  responses: { json, badRequest, notFound },
  isInItem: (ctx: RouteContext): ctx is DesignRouteContext => 'DESIGN_DB' in ctx.env,
  answerInItem: (ctx: DesignRouteContext) => handleDesignRequest(ctx),
  handleList: (ctx) => handleDesignList(ctx),
  doors: [(ctx) => handleDesignIndexRoutes(ctx), (ctx) => handleDesignRoomRoutes(ctx)],
  requireOwner,
  readBody,
  indexService,
  indexFor,
  grantCallerOf,
  resolveGrant: resolveDesignGrant,
  agentHeaders: AGENT_HEADERS,
  route: (ctx, designId) => designRoom(ctx.env, designId).route(ctx.request, identityOf(ctx)),
  renamesAtIndex: (ctx) => !!(ctx.token || ctx.workbench),
  // The intent as the index keeps it ("pages:diagram"), as the editor sends it; with none given, a seeded tab given as
  // a template supplies it, as the design's own create does.
  intentOf: (body) => {
    const given = body.intent === undefined ? null : readCreationIntent(body.intent);
    if (given && !given.ok) return intentRejected();
    const intent = given?.ok ? given.intent : seededIntentOf(body.tabs);
    return intent ? [intent.mode, intent.tabKind].join(':') : null;
  },
});

// A design the index knows that nothing has started yet starts on its first read, as the owner the grant names.
const startedDesign = createItemStart<DesignRouteContext, DesignDTO>({
  collection: 'designs',
  idKey: 'designId',
  getItem: (...args) => getDesign(...args),
  init: (env, designId, started) =>
    initDesign(env, designId, { ...started, source: null, opensIn: null, tabKind: null }),
  // A visitor, signed in or not, is never recorded as the owner.
  startsAsLinkPerson: false,
  notifyMilestone: (...args) => notifyMilestone(...args),
});

// The design's tabs alone, for the Share dialog's tab picker on liveworkspace.app.
const designTabs = createItemTabs<DesignRouteContext>({
  gateGrant,
  passes: {},
  readTabs: (...args) => readDesignTabs(...args),
  isStarted: async (env, designId) => (await readDesignMeta(env, designId)) !== null,
  notFound,
  corsHeaders: CORS_HEADERS,
});

// Everything about one design, inside its Durable Object (design-room/design-route.ts).
export async function handleDesignRequest(ctx: DesignRouteContext): Promise<Response> {
  const { request, env, segments } = ctx;
  if (segments[1] !== 'designs') return notFound();
  // A design in the Trash answers its owner and team 410 `design_trashed`, as the index's grant says
  // (docs/specs/013-workspace/trash.md "While a design is in the Trash"): every read and write of it, so an editor
  // left open on another device stops and says why. A link reaches nothing there, so its visitor gets a 404.
  if (ctx.grant?.trashed && segments.length >= 3) return designTrashed();
  if (segments.length === 2) {
    if (request.method === 'POST') {
      const read = await readBody(ctx);
      if (read instanceof Response) return read;
      const body = read as Omit<Partial<DesignDTO>, 'tabs'> & {
        tabs?: Tab[];
        intent?: unknown;
        markUsed?: unknown;
      };
      const owner = requireOwner(ctx);
      if (owner instanceof Response) return owner;
      if (!body.id || typeof body.name !== 'string') {
        return badRequest('missing id/name');
      }
      // The design's own dates (docs/specs/015-api/api.md "Design dates"), refused whole when
      // invalid, before anything is written.
      const dates = designDates(body, Date.now());
      if (!dates.ok) return badRequest('invalid design dates');
      // Seeded tabs given as a template are compiled first (docs/specs/015-api/api.md);
      // with no intent given, the first compiled tab supplies it, as the MCP derives it.
      let derivedIntent: CreationIntent | null = null;
      if (Array.isArray(body.tabs)) {
        const seed = compileSeededTabs(body.tabs, body.id);
        if ('refusal' in seed) return json(seed.refusal.body, { status: seed.refusal.status });
        body.tabs = seed.tabs as Tab[];
        derivedIntent = seed.intent;
      }
      // The creation intent (docs/specs/013-workspace/default-folders.md): which default folder a
      // create at the root of My Work lands in. Malformed, it refuses the create.
      const intent =
        body.intent === undefined && derivedIntent
          ? { ok: true as const, intent: derivedIntent }
          : readCreationIntent(body.intent);
      if (!intent.ok) {
        console.warn('designs: rejected reason=intent_invalid');
        return intentRejected();
      }
      // Whether making it is a use (docs/specs/015-api/api.md "Marking a design used"): absent
      // counts; anything but a boolean refuses the create before anything is written.
      const making = readMarkUsed(body.markUsed);
      if (!making.ok) {
        console.warn('designs: rejected reason=mark_used_invalid');
        return badRequest(MARK_USED_INVALID);
      }
      // Validate any seeded tabs up front (structure + per-tab byte cap) so a
      // create can't smuggle a malformed / oversized tab past the tab gate.
      if (Array.isArray(body.tabs)) {
        // Former stored shapes (an offline sync, an API-token script) are
        // migrated before validation, as every tab read migrates them (docs/specs/015-api/api.md).
        body.tabs = body.tabs.map((tab) => migrateIncomingTab(tab) as Tab);
        for (const tab of body.tabs) {
          if (!isValidTab(tab)) return badRequest('invalid tab');
          // The cap D1's row sets (docs/specs/015-api/api.md "Tab size"), measured as stored,
          // before anything is written, so a create never leaves a design without its tabs.
          const bytes = tabDataBytes(tab);
          if (bytes > MAX_TAB_BYTES) {
            logTabRefused('create', tab.id, bytes);
            return payloadTooLarge();
          }
        }
      }
      // A create is the index's item made a moment ago (or, for an API client, by the worker on its behalf): its
      // grant must be for this design, at edit. A design already started is a re-commit of its owner's own id, never
      // a way to take someone else's.
      if (!(await gateEdit(ctx, body.id))) return forbidden();
      const clash = await getDesign(env, body.id);
      // The item starts as the owner the index names in the grant, whoever commits it first; a grant that names
      // none starts it as the caller's. Only a started item's owner re-commits it.
      const startOwner = ctx.grant?.owner ?? owner;
      if (clash && clash.ownerId !== owner) return forbidden();
      // The name cap (docs/specs/006-design/name-length.md): shortened here,
      // whoever the caller. A re-commit of the caller's own id compares against
      // what it already stores, so an unchanged pre-cap name is kept.
      const name = capStoredName(body.name, clash?.name ?? null, 'design');
      if (!name) return badRequest('missing id/name');
      const incomingTabs: Tab[] | null = Array.isArray(body.tabs)
        ? body.tabs.map((tab) => ({
            ...tab,
            // An agent's or the API's tab write keeps no connection (connected-tabs.md "Agents and the CLI").
            ...(ctx.token ? { connection: undefined } : {}),
            name: capStoredName(
              tab.name,
              clash?.tabs.find((t) => t.id === tab.id)?.name ?? null,
              'tab',
            ),
          }))
        : null;
      // A `presentation` field (the slide deck an editor on an older build may still send,
      // docs/specs/012-collaboration/presentation-mode.md "Saved data") is ignored.
      // Tabs are the design's own (each design has its own store), so a seeded tab id can never name another
      // design's tab: a synced-back offline copy keeps its ids.
      const seeded = incomingTabs;
      // Only a genuine create takes the body's dates: a re-commit keeps the stored created date
      // (the upsert never rewrites it) and is modified now.
      const savedAt = clash ? Date.now() : dates.savedAt;
      // The design's own row: what it knows of itself, its dates, and on a genuine create the type catalogue
      // (docs/specs/015-api/api.md "Storage"); a re-commit keeps its owner, team, provenance, intent and catalogue.
      await initDesign(env, body.id, {
        name,
        ownerId: startOwner,
        teamId: ctx.grant?.team ?? null,
        // Provenance (docs/specs/013-workspace/folders.md): only the closed set of generated sources
        // is accepted; anything else (or absent) is a user-made design.
        source: isDesignSource(body.source) ? body.source : null,
        // The creation intent, recorded once (docs/specs/013-workspace/default-folders.md "Recorded intent").
        opensIn: intent.intent?.mode ?? null,
        tabKind: intent.intent?.tabKind ?? null,
        savedAt,
        createdAt: dates.createdAt,
      });
      // Seed tabs if the caller provided them. The live app's
      // welcome flow uses this when it commits a fresh design
      // id — it ships the templated tab inline so the very
      // first per-tab fetch already has data.
      if (seeded) {
        try {
          await seedTabs(env, body.id, seeded, savedAt);
        } catch (error) {
          if (error instanceof TabTooLargeError) return payloadTooLarge();
          throw error;
        }
      }
      const liveDoc = await getDesign(env, body.id);
      if (!clash) console.info('[designs] created', { designId: body.id, marked: making.markUsed });
      // A genuine create may be the owner's tenth design (docs/specs/014-identity/transactional-email.md #6).
      if (!clash) ctx.waitUntil?.(notifyMilestone(env, owner));
      return json({ design: liveDoc && withSpaceTold(liveDoc, owner, ctx.teams) }, { status: 201 });
    }
  }

  // /api/designs/<id>/tabs
  const tabsOf = itemTabsRequest(request.method, segments, 'designs');
  if (tabsOf) return designTabs(ctx, tabsOf);

  // /api/designs/<id>
  if (segments.length === 3) {
    const id = segments[2]!;
    if (request.method === 'GET') {
      // Read access is the grant's (docs/specs/013-workspace/share-roles.md): a miss is 404, never 403, so a
      // guessed id can't probe existence.
      const view = parseViewQuery(new URL(request.url), 'design');
      if (view instanceof Response) return view;
      const grant = await gateGrant(ctx, id, null, null, COMMUNITY_CONTENT);
      if (!grant) return notFound();
      const d = await startedDesign(ctx, id);
      if (!d) return missingDesign(ctx, id);
      // Redacted for every non-owner (redact-design.ts); a Community visitor sees the post's redactions
      // (docs/specs/025-community/community.md); a tab-scoped visitor
      // (docs/specs/013-workspace/tab-scoped-share-links.md) sees the other tabs locked.
      const caller = ctx.resolveOwner();
      const reader = redactDesignForReader(d, caller, teamsWithGrant(ctx.teams, ctx.grant));
      // Its space's own read carries the post's state, for the header's Public badge after a reload.
      const seen =
        caller !== null && grant.shareCode === null
          ? { ...reader, communityState: await readSpaceCommunityState(ctx.env) }
          : reader;
      const liveDoc = redactDesignForScope(
        grant.community ? redactDesignForCommunity(reader) : seen,
        grant.tabScope,
      );
      // The overview view (docs/specs/024-agents/design-views.md), after the same gate and scope.
      if (view) return answerOverview(ctx, view, liveDoc, grant.tabScope, grant.community);
      return json({ design: liveDoc });
    }
    if (request.method === 'PUT') {
      // Body: { name?, tabIds?, tabs? }: name renames the design here (the index's title is the editor's own call,
      // or the worker's for an API client); `tabs` (preferred, docs/specs/006-design/tab-folders.md) reorders
      // and sets each tab's folder; `tabIds` is the legacy folder-less shape. All optional.
      const read = await readBody(ctx);
      if (read instanceof Response) return read;
      const body = read as {
        name?: string;
        tabIds?: unknown;
        tabs?: unknown;
        // A `presentation` field (the slide deck an older build may send) is ignored
        // (docs/specs/012-collaboration/presentation-mode.md "Saved data").
      };
      const owner = requireOwner(ctx);
      if (owner instanceof Response) return owner;
      if (!(await gateEdit(ctx, id))) return (await gateGrant(ctx, id)) ? forbidden() : notFound();
      const existing = await startedDesign(ctx, id);
      if (!existing) return missingDesign(ctx, id);
      const order = Array.isArray(body.tabs)
        ? readReorderEntries(body.tabs)
        : Array.isArray(body.tabIds)
          ? readReorderEntries(body.tabIds)
          : undefined;
      if (order === null) return badRequest('invalid tabs');
      // A rename meets the name cap (docs/specs/006-design/name-length.md); a
      // name echoed back unchanged (a reorder) is kept even if it predates it.
      const name =
        typeof body.name === 'string'
          ? capStoredName(body.name, existing.name, 'design')
          : existing.name;
      if (!name) return badRequest('missing name');
      await renameDesign(env, id, name, Date.now());
      if (order) await reorderTabs(env, id, order);
      const liveDoc = await getDesign(env, id);
      // An agent's rename reaches the open editors (docs/specs/024-agents/agent-changesets.md "Whole-tab saves and tab
      // renames"); an editor sends its own rename to the room itself.
      // An agent's tab order and folders (the MCP's change_tabs, tab-folders.md "Agents") reach them the same way.
      if (ctx.token && liveDoc && (name !== existing.name || order))
        ctx.waitUntil?.(relayDesignRename(env, id, liveDoc.name, liveDoc.tabs));
      return json({
        design: liveDoc
          ? redactDesignForReader(liveDoc, owner, teamsWithGrant(ctx.teams, ctx.grant))
          : liveDoc,
      });
    }
  }

  // /api/designs/<id>/community: publish to, edit in or remove from Community
  // (docs/specs/025-community/community.md).
  {
    const communityResp = await handleCommunityOwnerRoutes(ctx);
    if (communityResp) return communityResp;
  }

  // /api/designs/<id>/shared-tabs — what a delete leaves behind in other
  // designs (docs/specs/006-design/tab-design-many-to-many.md).
  {
    const sharedTabsResp = await handleDesignSharedTabs(ctx);
    if (sharedTabsResp) return sharedTabsResp;
  }

  const subResp = await handleDesignSubresources(ctx);
  if (subResp) return subResp;

  return notFound();
}
