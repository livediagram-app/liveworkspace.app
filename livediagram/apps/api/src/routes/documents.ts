// /api/documents: a canvas's content and what it knows of itself (name, owner, provenance), its tabs, comments and
// slide deck, and the realtime room. Where a canvas is filed, who may open it, its sharing and its Trash are the
// index's (liveworkspace/docs/specs/004-index/one-explorer.md); the doors an API client still calls for those are answered from it
// (document-index-routes.ts).

import {
  createItemDoors,
  createItemStart,
  createItemTabs,
} from '@liveworkspace/api-core/routes/item-doors';
import { teamsWithGrant, withSpaceTold } from '@liveworkspace/api-kit/redact-item';
import { AGENT_HEADERS } from '../changesets/front-door';
import type { Tab } from '@livediagram/document';
import { isValidTab, migrateIncomingTab, parseSlides } from '@livediagram/document';
import { itemTabsRequest } from '@liveworkspace/index-app';
import { capStoredName } from '@liveworkspace/api-kit/stored-name';
import {
  MAX_DECK_LEN,
  MAX_TAB_BYTES,
  TabTooLargeError,
  logTabRefused,
  tabDataBytes,
} from '../limits';
import {
  INTENT_INVALID,
  MARK_USED_INVALID,
  indexIntentOf,
  readCreationIntent,
  readMarkUsed,
} from '@livediagram/api-schema';
import { getDocument, readReorderEntries, reorderTabs, seedTabs } from '../db';
import {
  badRequest,
  CORS_HEADERS,
  documentTrashed,
  forbidden,
  json,
  notFound,
  payloadTooLarge,
} from '../responses';
import { documentDates, isDocumentSource } from '@livediagram/api-schema';
import {
  redactDocumentForCommunity,
  redactDocumentForReader,
  redactDocumentForScope,
} from '../redact-document';
import { answerOverview, parseViewQuery } from './document-views-route';
import { notifyMilestone } from '../email/notifications';
import { reportOwnerActivity } from '@liveworkspace/index-app';
import { accountCredentials } from '../auth/accounts';
import { handleDocumentSharedTabs } from './document-shared-tabs-route';
import { handleCommunityOwnerRoutes } from './community-owner-routes';
import { relayDeckSlides, relayDocumentRename } from '../room-client';
import { lockCreatedTabs, lockRecommittedTabs } from '../whole-tab-lock';
import { handleDocumentRoomRoutes } from './document-room-routes';
import { handleDocumentGithubRoutes } from './document-github-routes';
import { handleDocumentSubresources } from './document-subresource-routes';
import { compileSeededTabs, seedIntentOf } from './document-seed';
import type { DocumentDTO } from '../types';
import {
  initDocument,
  readDocumentMeta,
  readDocumentTabs,
  appendDocumentSlides,
  renameDocument,
  setDocumentPresentation,
} from '../document-room/document-content';
import { identityOf } from '../document-room/document-route';
import { readSpaceCommunityState } from '../document-room/community-post';
import { documentRoom } from '../document-client';
import { indexFor, indexService } from '../index-service';
import { handleDocumentIndexRoutes, handleDocumentList } from './document-index-routes';
import { resolveDocumentGrant } from './document-grant';
import {
  COMMUNITY_CONTENT,
  gateEdit,
  gateGrant,
  grantCallerOf,
  missingDocument,
  requireOwner,
  type DocumentRouteContext,
  type RouteContext,
  readBody,
} from './context';

function intentRejected(): Response {
  return json({ error: INTENT_INVALID }, { status: 400 });
}

// /api/documents in the worker: @liveworkspace/api-core's (routes/item-doors.ts), which settles who asks and hands the
// request to the document's own Durable Object.
export const handleDocuments = createItemDoors({
  collection: 'documents',
  noun: 'document',
  responses: { json, badRequest, notFound },
  isInItem: (ctx: RouteContext): ctx is DocumentRouteContext => 'DOCUMENT_DB' in ctx.env,
  answerInItem: (ctx: DocumentRouteContext) => handleDocumentRequest(ctx),
  handleList: (ctx) => handleDocumentList(ctx),
  doors: [(ctx) => handleDocumentIndexRoutes(ctx), (ctx) => handleDocumentRoomRoutes(ctx)],
  requireOwner,
  readBody,
  indexService,
  indexFor,
  grantCallerOf,
  resolveGrant: resolveDocumentGrant,
  agentHeaders: AGENT_HEADERS,
  route: (ctx, documentId) => documentRoom(ctx.env, documentId).route(ctx.request, identityOf(ctx)),
  renamesAtIndex: (ctx) => !!(ctx.token || ctx.workbench),
  intentOf: (body) => {
    const given = body.intent === undefined ? null : readCreationIntent(body.intent);
    if (given && !given.ok) return intentRejected();
    return given ? indexIntentOf(given.intent) : seedIntentOf(body.tabs);
  },
});

// A document the index knows that nothing has started yet starts on its first read, as the owner the grant names.
const startedDocument = createItemStart<DocumentRouteContext, DocumentDTO>({
  collection: 'documents',
  idKey: 'documentId',
  getItem: (...args) => getDocument(...args),
  init: (env, documentId, started) => initDocument(env, documentId, { ...started, source: null }),
  startsAsLinkPerson: true,
  notifyMilestone: (...args) => notifyMilestone(...args),
});

// The document's tabs alone, for the Share dialog's tab picker on liveworkspace.app.
const documentTabs = createItemTabs<DocumentRouteContext>({
  gateGrant,
  passes: {},
  readTabs: (...args) => readDocumentTabs(...args),
  isStarted: async (env, documentId) => (await readDocumentMeta(env, documentId)) !== null,
  notFound,
  corsHeaders: CORS_HEADERS,
});

// Everything about one canvas, inside its Durable Object (document-room/document-route.ts).
export async function handleDocumentRequest(ctx: DocumentRouteContext): Promise<Response> {
  const { request, env, segments } = ctx;
  if (segments[1] !== 'documents') return notFound();
  // A canvas in the Trash answers its owner and team 410 `document_trashed`, as the index's grant says
  // (docs/specs/013-workspace/trash.md). Its preview still shows in the Trash's rows: that is liveworkspace's
  // (liveworkspace/docs/specs/006-media/previews.md), behind the index, which lets its owner and team see it.
  if (ctx.grant?.trashed && segments.length >= 3) return documentTrashed();
  if (segments.length === 2) {
    if (request.method === 'POST') {
      const read = await readBody(ctx);
      if (read instanceof Response) return read;
      const body = read as Omit<Partial<DocumentDTO>, 'tabs'> & {
        tabs?: Tab[];
        intent?: unknown;
        markUsed?: unknown;
      };
      const owner = requireOwner(ctx);
      if (owner instanceof Response) return owner;
      if (!body.id || typeof body.name !== 'string') {
        return badRequest('missing id/name');
      }
      // The canvas's own dates (docs/specs/015-api/api.md "Document dates"), refused whole when invalid, before
      // anything is written.
      const dates = documentDates(body, Date.now());
      if (!dates.ok) return badRequest('invalid document dates');
      // Seeded tabs given as a graph, Mermaid or a template are compiled first (docs/specs/015-api/api.md).
      if (Array.isArray(body.tabs)) {
        const seed = compileSeededTabs(body.tabs, body.id);
        if ('refusal' in seed) return json(seed.refusal.body, { status: seed.refusal.status });
        body.tabs = seed.tabs as Tab[];
      }
      // The creation intent (docs/specs/013-workspace/default-folders.md) is the index's, which filed the canvas
      // by it; a malformed one still refuses the create.
      if (body.intent !== undefined && !readCreationIntent(body.intent).ok) {
        console.warn('documents: rejected reason=intent_invalid');
        return intentRejected();
      }
      // Whether making it is a use (docs/specs/015-api/api.md "Marking a document used"): absent counts; anything
      // but a boolean refuses the create before anything is written.
      const making = readMarkUsed(body.markUsed);
      if (!making.ok) {
        console.warn('documents: rejected reason=mark_used_invalid');
        return badRequest(MARK_USED_INVALID);
      }
      // Validate any seeded tabs up front (structure + per-tab byte cap) so a create can't smuggle a malformed or
      // oversized tab past the tab gate.
      if (Array.isArray(body.tabs)) {
        // Former stored shapes (a Google Drive copy, an offline sync, an API-token script) are migrated before
        // validation, as every tab read migrates them (docs/specs/015-api/api.md).
        body.tabs = body.tabs.map((tab) => migrateIncomingTab(tab) as Tab);
        for (const tab of body.tabs) {
          if (!isValidTab(tab)) return badRequest('invalid tab');
          // The tab size cap (docs/specs/015-api/api.md "Tab size"), measured as stored, before anything is
          // written, so a create never leaves a canvas without its tabs.
          const bytes = tabDataBytes(tab);
          if (bytes > MAX_TAB_BYTES) {
            logTabRefused('create', tab.id, bytes);
            return payloadTooLarge();
          }
        }
      }
      // A create is the index's item made a moment ago (by the editor, or by the worker for an API client): its
      // grant must be for this canvas, at edit. A canvas already started is a re-commit of its owner's own id,
      // never a way to take someone else's.
      if (!(await gateEdit(ctx, body.id))) return forbidden();
      const clash = await getDocument(env, body.id);
      // The item starts as the owner the index names in the grant, whoever commits it first; a grant that names
      // none starts it as the caller's. Only a started item's owner re-commits it.
      const startOwner = ctx.grant?.owner ?? owner;
      if (clash && clash.ownerId !== owner) return forbidden();
      // The name cap (docs/specs/006-document/name-length.md): shortened here, whoever the caller. A re-commit of
      // the caller's own id compares against what it already stores, so an unchanged pre-cap name is kept.
      const name = capStoredName(body.name, clash?.name ?? null, 'document');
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
      if (typeof body.presentation === 'string' && body.presentation.length > MAX_DECK_LEN) {
        return badRequest('presentation too large');
      }
      const presentation = typeof body.presentation === 'string' ? body.presentation : null;
      // Only a genuine create takes the body's dates: a re-commit keeps the stored created date and is modified now.
      const savedAt = clash ? Date.now() : dates.savedAt;
      // The canvas's own row: what it knows of itself, its dates and, usually none, the slide deck an Offline Mode
      // sync built offline (docs/specs/006-document/offline-mode.md); a re-commit keeps its owner, team,
      // provenance and deck.
      await initDocument(env, body.id, {
        name,
        ownerId: startOwner,
        teamId: ctx.grant?.team ?? null,
        // Provenance (docs/specs/013-workspace/folders.md): only the closed set of generated sources is
        // accepted; anything else (or absent) is a user-made canvas.
        source: isDocumentSource(body.source) ? body.source : null,
        savedAt,
        createdAt: dates.createdAt,
        presentation: clash ? null : presentation,
      });
      // Tab ids belong to the canvas (each lives in its own canvas's store), so seeded tabs are written under the
      // ids they carry: the editor's welcome flow ships the templated tab inline so the first per-tab fetch
      // already has data.
      if (incomingTabs) {
        // A re-commit (what an offline sync sends) writes over the stored tabs, so it is locked like a save; a create
        // keeps only its creator's entries (docs/specs/013-workspace/share-roles.md "The collab key").
        const writer = ctx.token ? null : owner;
        const seeded = clash
          ? await lockRecommittedTabs(env, body.id, incomingTabs, writer)
          : await lockCreatedTabs(body.id, incomingTabs, writer);
        try {
          await seedTabs(env, body.id, seeded, savedAt);
        } catch (error) {
          if (error instanceof TabTooLargeError) return payloadTooLarge();
          throw error;
        }
      }
      const liveDoc = await getDocument(env, body.id);
      if (!clash)
        console.info('[documents] created', { documentId: body.id, marked: making.markUsed });
      // A genuine create may be the owner's tenth canvas (docs/specs/014-identity/transactional-email.md #6).
      if (!clash) ctx.waitUntil?.(notifyMilestone(env, owner));
      // liveworkspace's onboarding series: they made something (@liveworkspace/index-app reportOwnerActivity).
      if (!clash) ctx.waitUntil?.(reportOwnerActivity(accountCredentials(env), owner, Date.now()));
      return json(
        { document: liveDoc && withSpaceTold(liveDoc, owner, ctx.teams) },
        { status: 201 },
      );
    }
  }

  // /api/documents/<id>/tabs
  const tabsOf = itemTabsRequest(request.method, segments, 'documents');
  if (tabsOf) return documentTabs(ctx, tabsOf);

  // /api/documents/<id>
  if (segments.length === 3) {
    const id = segments[2]!;
    if (request.method === 'GET') {
      // Read access is the grant's (docs/specs/013-workspace/share-roles.md): a miss is 404, never 403, so a
      // guessed id can't probe existence.
      const view = parseViewQuery(new URL(request.url), 'document');
      if (view instanceof Response) return view;
      const grant = await gateGrant(ctx, id, null, null, COMMUNITY_CONTENT);
      if (!grant) return notFound();
      const d = await startedDocument(ctx, id);
      if (!d) return missingDocument(ctx, id);
      // Redacted for every non-owner (redact-document.ts); a Community visitor sees the post's redactions; a
      // tab-scoped visitor (docs/specs/013-workspace/tab-scoped-share-links.md) sees the other tabs locked.
      const caller = ctx.resolveOwner();
      const reader = redactDocumentForReader(d, caller, teamsWithGrant(ctx.teams, ctx.grant));
      // Its space's own read carries the post's state, for the header's Public badge after a reload.
      const seen =
        caller !== null && grant.shareCode === null
          ? { ...reader, communityState: await readSpaceCommunityState(ctx.env) }
          : reader;
      const liveDoc = redactDocumentForScope(
        grant.community ? redactDocumentForCommunity(reader) : seen,
        grant.tabScope,
      );
      // The overview view (docs/specs/024-agents/document-views.md), after the same gate and scope.
      if (view) return answerOverview(ctx, view, liveDoc, grant.tabScope, grant.community);
      // Kept in GitHub: the editor's first paint and the CLI know. A Community visitor sees any read-only diagram.
      const github = grant.community || ctx.workbench ? undefined : env.GITHUB_KEEP?.summary();
      return json({ document: github ? { ...liveDoc, github } : liveDoc });
    }
    if (request.method === 'PUT') {
      // Body: { name?, tabIds?, tabs?, presentation? }: name renames the canvas here (the index's title is the
      // editor's own call, or the worker's for an API client); `tabs` (preferred,
      // docs/specs/006-document/tab-folders.md) reorders and sets each tab's folder; `tabIds` is the legacy
      // folder-less shape. All optional.
      const read = await readBody(ctx);
      if (read instanceof Response) return read;
      const body = read as {
        name?: string;
        tabIds?: unknown;
        tabs?: unknown;
        // Slide deck (docs/specs/012-collaboration/presentation-mode.md): serialised StoredPresentation, or null to
        // clear. Absent leaves the stored deck alone, so an ordinary rename can never wipe it.
        presentation?: string | null;
        // Slides to append to the deck (presentation-mode.md "Slides an agent appends"): the MCP's add_tab.
        appendSlides?: unknown;
      };
      const owner = requireOwner(ctx);
      if (owner instanceof Response) return owner;
      if (!(await gateEdit(ctx, id))) return (await gateGrant(ctx, id)) ? forbidden() : notFound();
      const existing = await startedDocument(ctx, id);
      if (!existing) return missingDocument(ctx, id);
      // The tab order, read whole before anything is written: one malformed entry refuses the request, rename and
      // all.
      const order = Array.isArray(body.tabs)
        ? readReorderEntries(body.tabs)
        : Array.isArray(body.tabIds)
          ? readReorderEntries(body.tabIds)
          : undefined;
      if (order === null) return badRequest('invalid tabs');
      // A rename meets the name cap (docs/specs/006-document/name-length.md); a name echoed back unchanged (a
      // reorder) is kept even if it predates it.
      const name =
        typeof body.name === 'string'
          ? capStoredName(body.name, existing.name, 'document')
          : existing.name;
      if (!name) return badRequest('missing name');
      if (
        body.presentation !== undefined &&
        body.presentation !== null &&
        (typeof body.presentation !== 'string' || body.presentation.length > MAX_DECK_LEN)
      ) {
        return badRequest('presentation too large');
      }
      // Appended slides (presentation-mode.md "Slides an agent appends"): checked here, merged into the stored deck
      // below by id (appendDocumentSlides), so a deck someone has open is never read and written back whole by the
      // caller. Never with a whole deck.
      const appendSlides =
        body.appendSlides === undefined ? undefined : parseSlides(body.appendSlides);
      if (appendSlides === null || (appendSlides && body.presentation !== undefined))
        return badRequest('invalid appendSlides');
      // First, so a refused append writes nothing else either.
      if (appendSlides) {
        const appended = await appendDocumentSlides(env, id, appendSlides, MAX_DECK_LEN);
        if (appended === 'too_large') return badRequest('presentation too large');
        if (appended === null) return json({ error: 'deck_busy' }, { status: 409 });
        // Every open editor appends them too, so its next deck edit keeps them.
        if (appended.added.length > 0) ctx.waitUntil?.(relayDeckSlides(env, id, appended.added));
      }
      await renameDocument(env, id, name, Date.now());
      // Only when the caller actually sent the field: `undefined` means "not my business", which is what every
      // existing client sends.
      if (body.presentation !== undefined)
        await setDocumentPresentation(env, id, body.presentation);
      if (order) await reorderTabs(env, id, order);
      const liveDoc = await getDocument(env, id);
      // An agent's rename reaches the open editors (docs/specs/024-agents/agent-changesets.md "Whole-tab saves and
      // tab renames"); an editor sends its own rename to the room itself.
      // An agent's tab order and folders (the MCP's change_tabs, tab-folders.md "Agents") reach them the same way.
      if (ctx.token && liveDoc && (name !== existing.name || order))
        ctx.waitUntil?.(relayDocumentRename(env, id, liveDoc.name, liveDoc.tabs));
      // Redacted like the GET: an edit-role share visitor passes gateEdit (see redact-document.ts).
      return json({
        document: liveDoc
          ? redactDocumentForReader(liveDoc, owner, teamsWithGrant(ctx.teams, ctx.grant))
          : liveDoc,
      });
    }
  }

  // /api/documents/<id>/community: publish to, edit in or remove from Community
  // (docs/specs/025-community/community.md).
  {
    const communityResp = await handleCommunityOwnerRoutes(ctx);
    if (communityResp) return communityResp;
  }

  // /api/documents/<id>/shared-tabs: what a delete leaves behind in other canvases
  // (docs/specs/006-document/tab-document-many-to-many.md).
  {
    const sharedTabsResp = await handleDocumentSharedTabs(ctx);
    if (sharedTabsResp) return sharedTabsResp;
  }

  // /api/documents/<id>/github: kept in GitHub (docs/specs/027-repositories/github-diagrams.md).
  {
    const githubResp = await handleDocumentGithubRoutes(ctx);
    if (githubResp) return githubResp;
  }

  const subResp = await handleDocumentSubresources(ctx);
  if (subResp) return subResp;

  return notFound();
}
