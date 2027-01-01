// /api/sites: a site's content and what it knows of itself (name, owner, provenance), its tabs, comments,
// cards, sheets and forms, and the realtime room. Where a site is filed, who may open it, its sharing and its
// Trash are the index's (liveworkspace/docs/specs/004-index/one-explorer.md); the doors an API client still calls for those are
// answered from it (site-index-routes.ts).

import { withSpaceTold } from '@liveworkspace/api-kit/redact-item';
import { AGENT_HEADERS } from '../changesets/front-door';
import type { Tab } from '@livesites/design';
import { isValidTab, migrateIncomingTab } from '@livesites/design';
import {
  createItemGrant,
  dropRefusedCreate,
  itemSourceOf,
  itemTabsOf,
  itemTabsRequest,
  itemTabsResponse,
  type ItemCreateRequest,
  forgetPutAwayGrant,
  itemAgentOf,
} from '@liveworkspace/index-app';
import { capStoredName } from '@liveworkspace/api-kit/stored-name';
import { MAX_TAB_BYTES, TabTooLargeError, logTabRefused, tabDataBytes } from '../limits';
import {
  INDEX_GRANT_HEADER,
  INTENT_INVALID,
  MARK_USED_INVALID,
  creationIntentOf,
  readCreationIntent,
  readMarkUsed,
  type CreationIntent,
} from '@livesites/api-schema';
import { getSite, readReorderEntries, reorderTabs, seedTabs } from '../db';
import {
  badRequest,
  CORS_HEADERS,
  siteTrashed,
  forbidden,
  json,
  notFound,
  payloadTooLarge,
} from '../responses';
import { siteDates, isSiteSource } from '@livesites/api-schema';
import { redactSiteForCommunity, redactSiteForReader, redactSiteForScope } from '../redact-site';
import { handleCommunityOwnerRoutes } from './community-owner-routes';
import { answerOverview, parseViewQuery } from './site-views-route';
import { handleSiteSharedTabs } from './site-shared-tabs-route';
import { relaySiteRename } from '../room-client';
import { handleSiteRoomRoutes } from './site-room-routes';
import { handleSiteSubresources } from './site-subresource-routes';
import { seededTabsOf } from './site-seed';
import type { SiteDTO } from '../types';
import { notifyMilestone } from '../email/notifications';
import { initSite, readSiteMeta, readSiteTabs, renameSite } from '../site-room/site-content';
import { identityOf } from '../site-room/site-route';
import { readSpaceCommunityState } from '../site-room/community-post';
import { siteRoom } from '../site-client';
import { indexFor, indexService, linkCodeOf } from '../index-service';
import { handleSiteIndexRoutes, handleSiteList } from './site-index-routes';
import { resolveSiteGrant } from './site-grant';
import {
  COMMUNITY_CONTENT,
  gateEdit,
  gateGrant,
  grantCallerOf,
  missingSite,
  requireOwner,
  type SiteRouteContext,
  type RouteContext,
  readBody,
} from './context';

function isSiteContext(ctx: RouteContext): ctx is SiteRouteContext {
  return 'SITE_DB' in ctx.env;
}

// The longest design id the worker names a Durable Object by. Ids are UUIDs; this only stops a hostile create from
// naming objects with megabyte ids.
const MAX_SITE_ID = 200;

function intentRejected(): Response {
  return json({ error: INTENT_INVALID }, { status: 400 });
}

// /api/sites in the worker. The list and the index's doors (delete, copy, share) are answered from the index;
// the realtime room's ticket and upgrade here; everything else about one site, a create included, runs inside that
// site's Durable Object (docs/specs/015-api/api.md "Storage"), with the caller's identity and the index's grant as
// settled here.
export async function handleSites(ctx: RouteContext): Promise<Response> {
  const { request, segments } = ctx;
  if (segments[1] !== 'sites') return notFound();
  if (isSiteContext(ctx)) return handleSiteRequest(ctx);
  if (segments.length === 2 && request.method === 'GET') return handleSiteList(ctx);
  const indexResp = await handleSiteIndexRoutes(ctx);
  if (indexResp) return indexResp;
  const roomResp = await handleSiteRoomRoutes(ctx);
  if (roomResp) return roomResp;
  return forwardToSite(ctx);
}

// Hand a request about one site to its Durable Object, with the index's grant on it. A create names its site in
// the body, read here from a copy so the request goes on whole.
async function forwardToSite(ctx: RouteContext): Promise<Response> {
  const { request, segments } = ctx;
  let siteId = segments[2] ?? '';
  let grant: Awaited<ReturnType<typeof resolveSiteGrant>>;
  // Whether the index made the item for this create, to purge it when the room refuses the create.
  let madeNow = false;
  let renamedTo: string | null = null;
  // Where the index filed an API client's create, for its answer.
  let filed: { folderId: string | null; teamId: string | null } | null = null;
  // An API client's create that is a use of the site (docs/specs/015-api/api.md "Marking a site used").
  let marksUse = false;
  if (segments.length === 2) {
    if (request.method !== 'POST') return notFound();
    const read = await readBody({ ...ctx, request: request.clone() });
    if (read instanceof Response) return read;
    const owner = requireOwner(ctx);
    if (owner instanceof Response) return owner;
    const { id: named, name } = read;
    if (typeof named !== 'string' || !named || typeof name !== 'string') {
      return badRequest('missing id/name');
    }
    siteId = named;
    if (siteId.length > MAX_SITE_ID) return notFound();
    if (request.headers.get(INDEX_GRANT_HEADER)) {
      grant = await resolveSiteGrant(ctx, siteId);
    } else {
      // An API client's create: the worker makes the index's item for it, under the id it minted, and opens the
      // design with the grant that comes back. The id already taken is the same client re-committing its own
      // design: its grant decides.
      const create = createRequestOf(read);
      if (create instanceof Response) return create;
      const made = await createItemGrant(
        indexService,
        ctx.env,
        request,
        grantCallerOf(ctx),
        siteId,
        // The agent an API client's create was made by, for History (Work Tracker 1381).
        { ...create, agent: itemAgentOf(request, ctx.token, AGENT_HEADERS) ?? undefined },
        (body, status) => json(body, { status }),
      );
      if (made instanceof Response) return made;
      grant = made?.grant ?? null;
      // The index made the item now: a making (an id it already held is a re-commit, which is none).
      madeNow = Boolean(made?.item);
      if (made?.item) {
        filed = { folderId: made.item.folderId, teamId: made.item.teamId };
        const making = readMarkUsed(read.markUsed);
        marksUse = making.ok && making.markUsed;
      }
    }
  } else {
    if (!siteId || siteId.length > MAX_SITE_ID) return notFound();
    grant = await resolveSiteGrant(ctx, siteId);
    // An API client's rename is the index's title too; the editor renames there itself.
    if (segments.length === 3 && request.method === 'PUT' && (ctx.token || ctx.workbench)) {
      const body = await readBody({ ...ctx, request: request.clone() });
      if (!(body instanceof Response) && typeof body.name === 'string') renamedTo = body.name;
    }
  }
  if (grant instanceof Response) return grant;
  const res = await siteRoom(ctx.env, siteId).route(request, identityOf({ ...ctx, grant }));
  if (madeNow)
    await dropRefusedCreate(indexService, ctx.env, grantCallerOf(ctx), siteId, res.status);
  // A grant the room refused as put away is dropped, so the next call asks the index (Work Tracker 1323).
  forgetPutAwayGrant(indexService, request, grantCallerOf(ctx), siteId, res);
  // Making it is a use for the caller, recorded at the index beside the create as the editor records its own; never
  // waited on. The room's 400 for a markUsed that is not a boolean made nothing, so it records nothing.
  if (marksUse && res.status === 201) {
    const client = indexFor(ctx.env, grantCallerOf(ctx));
    if (client)
      ctx.waitUntil?.(
        client.recordOpen(siteId, null).catch((err: unknown) => {
          console.warn('[sites] use not recorded', { siteId, error: String(err) });
        }),
      );
  }
  if (renamedTo !== null && res.ok) {
    const title = capStoredName(renamedTo, null, 'site');
    const client = indexFor(ctx.env, grantCallerOf(ctx));
    if (title && client)
      ctx.waitUntil?.(
        client.updateItem(siteId, { title }).catch((err: unknown) => {
          console.warn('[index] rename failed', { siteId, error: String(err) });
        }),
      );
  }
  // An API client's create answers where the index filed it (the MCP names the folder it landed in).
  if (filed && res.status === 201) {
    const answer = await res.json<{ site?: SiteDTO | null }>();
    if (answer.site) answer.site = { ...answer.site, ...filed };
    return json(answer, { status: 201 });
  }
  return res;
}

// What an API client's create (POST /api/sites without a grant) asks the index for: the site's title, where it
// is filed (a folder or team named, else the index's default for its intent), its intent and provenance. A malformed
// intent refuses the create before the index makes anything.
function createRequestOf(body: Record<string, unknown>): ItemCreateRequest | Response {
  const read = body.intent === undefined ? null : readCreationIntent(body.intent);
  if (read && !read.ok) return intentRejected();
  // With no intent given, a seeded tab given as a template supplies it, as the site's own create does.
  const intent = read?.ok ? read.intent : seededIntentOf(body.tabs);
  const title =
    capStoredName(typeof body.name === 'string' ? body.name : '', null, 'site') || undefined;
  return {
    ...(title ? { title } : {}),
    // Left out, the index files it by its intent's default folder; a folder or team named is where it goes.
    ...(typeof body.folderId === 'string' || body.folderId === null
      ? { folderId: body.folderId }
      : {}),
    // Null is the caller's own space, on purpose; left out, it is their default space.
    ...(typeof body.teamId === 'string' || body.teamId === null ? { teamId: body.teamId } : {}),
    // The intent as the index keeps it, one word for filters and defaults ("pages:diagram"), as the editor sends it.
    intent: intent ? [intent.mode, intent.tabKind].join(':') : null,
    source: itemSourceOf(body.source),
  };
}

// The intent a create's seeded tabs supply when its first tab is given as a template (site-seed.ts), read without
// making it.
function seededIntentOf(tabs: unknown): CreationIntent | null {
  if (!Array.isArray(tabs)) return null;
  const first: unknown = tabs[0];
  if (typeof first !== 'object' || first === null) return null;
  const tab = first as { template?: unknown; elements?: unknown };
  return tab.template !== undefined && tab.elements === undefined
    ? creationIntentOf(undefined)
    : null;
}

// A site the index knows (the caller holds its grant) that nothing has started yet (a copy, or an item made in
// the Explorer and opened before its content was written) starts on its first read, as the owner the grant names
// (the index decides the owner). A grant from before the index named it falls back to its person, unless that person
// came in through a share link: a visitor, signed in or not, is never recorded as the owner. Null when there is no
// grant to start it with, or no owner to start it as.
async function startedSite(ctx: SiteRouteContext, id: string): Promise<SiteDTO | null> {
  const found = await getSite(ctx.env, id);
  if (found) return found;
  const grant = ctx.grant;
  if (!grant || grant.item !== id) return null;
  const ownerId = grant.owner ?? (linkCodeOf(grant.sub) || grant.shareCode ? null : grant.sub);
  if (!ownerId) return null;
  const now = Date.now();
  await initSite(ctx.env, id, {
    name: 'Untitled',
    ownerId,
    teamId: grant.team,
    source: null,
    opensIn: null,
    tabKind: null,
    savedAt: now,
    createdAt: now,
  });
  console.info('[sites] started on open', { siteId: id });
  if (ownerId === grant.sub) ctx.waitUntil?.(notifyMilestone(ctx.env, ownerId));
  return getSite(ctx.env, id);
}

// /api/sites/<id>/tabs: the site's tabs alone (`{ tabs: [{ id, name, kind }] }`), for the Share dialog's tab picker
// on liveworkspace.app (@liveworkspace/index-app tabs.ts), gated by the grant like a read. A tab's share link sees its
// own tab alone. Read from the tab rows, never their content.
async function siteTabs(ctx: SiteRouteContext, id: string): Promise<Response> {
  const grant = await gateGrant(ctx, id);
  if (!grant) return notFound();
  const rows = await readSiteTabs(ctx.env, id);
  if (rows.length === 0 && !(await readSiteMeta(ctx.env, id))) return notFound();
  return itemTabsResponse(itemTabsOf(rows, grant.tabScope), CORS_HEADERS);
}

// Everything about one site, inside its Durable Object (site-room/site-route.ts).
export async function handleSiteRequest(ctx: SiteRouteContext): Promise<Response> {
  const { request, env, segments } = ctx;
  if (segments[1] !== 'sites') return notFound();
  // A site in the Trash answers its owner and team 410 `site_trashed`, as the index's grant says
  // (docs/specs/013-workspace/trash.md "While a site is in the Trash"): every read and write of it, so an editor
  // left open on another device stops and says why. A link reaches nothing there, so its visitor gets a 404.
  if (ctx.grant?.trashed && segments.length >= 3) return siteTrashed();
  if (segments.length === 2) {
    if (request.method === 'POST') {
      const read = await readBody(ctx);
      if (read instanceof Response) return read;
      const body = read as Omit<Partial<SiteDTO>, 'tabs'> & {
        tabs?: Tab[];
        intent?: unknown;
        markUsed?: unknown;
      };
      const owner = requireOwner(ctx);
      if (owner instanceof Response) return owner;
      if (!body.id || typeof body.name !== 'string') {
        return badRequest('missing id/name');
      }
      // The site's own dates (docs/specs/015-api/api.md "Design dates"), refused whole when
      // invalid, before anything is written.
      const dates = siteDates(body, Date.now());
      if (!dates.ok) return badRequest('invalid design dates');
      // Seeded tabs given as a template are made first (docs/specs/015-api/api.md);
      // with no intent given, the first tab made supplies it, as the MCP derives it.
      let derivedIntent: CreationIntent | null = null;
      if (Array.isArray(body.tabs)) {
        const seed = seededTabsOf(
          body.tabs,
          body.id,
          ctx.token !== null && ctx.token !== undefined,
        );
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
        console.warn('sites: rejected reason=intent_invalid');
        return intentRejected();
      }
      // Whether making it is a use (docs/specs/015-api/api.md "Marking a site used"): absent
      // counts; anything but a boolean refuses the create before anything is written.
      const making = readMarkUsed(body.markUsed);
      if (!making.ok) {
        console.warn('sites: rejected reason=mark_used_invalid');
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
          // before anything is written, so a create never leaves a site without its tabs.
          const bytes = tabDataBytes(tab);
          if (bytes > MAX_TAB_BYTES) {
            logTabRefused('create', tab.id, bytes);
            return payloadTooLarge();
          }
        }
      }
      // A create is the index's item made a moment ago (or, for an API client, by the worker on its behalf): its
      // grant must be for this site, at edit. A site already started is a re-commit of its owner's own id, never
      // a way to take someone else's.
      if (!(await gateEdit(ctx, body.id))) return forbidden();
      const clash = await getSite(env, body.id);
      // The item starts as the owner the index names in the grant, whoever commits it first; a grant that names
      // none starts it as the caller's. Only a started item's owner re-commits it.
      const startOwner = ctx.grant?.owner ?? owner;
      if (clash && clash.ownerId !== owner) return forbidden();
      // The name cap (docs/specs/006-site/name-length.md): shortened here,
      // whoever the caller. A re-commit of the caller's own id compares against
      // what it already stores, so an unchanged pre-cap name is kept.
      const name = capStoredName(body.name, clash?.name ?? null, 'site');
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
      // Tabs are the site's own (each site has its own store), so a seeded tab id can never name another
      // site's tab: a synced-back offline copy keeps its ids.
      const seeded = incomingTabs;
      // Only a genuine create takes the body's dates: a re-commit keeps the stored created date
      // (the upsert never rewrites it) and is modified now.
      const savedAt = clash ? Date.now() : dates.savedAt;
      // The site's own row: what it knows of itself, its dates, and on a genuine create the type catalogue
      // (docs/specs/015-api/api.md "Storage"); a re-commit keeps its owner, team, provenance, intent and catalogue.
      await initSite(env, body.id, {
        name,
        ownerId: startOwner,
        teamId: ctx.grant?.team ?? null,
        // Provenance (docs/specs/013-workspace/folders.md): only the closed set of generated sources
        // is accepted; anything else (or absent) is a user-made design.
        source: isSiteSource(body.source) ? body.source : null,
        // The creation intent, recorded once (docs/specs/013-workspace/default-folders.md "Recorded intent").
        opensIn: intent.intent?.mode ?? null,
        tabKind: intent.intent?.tabKind ?? null,
        savedAt,
        createdAt: dates.createdAt,
      });
      // Seed tabs if the caller provided them. The live app's
      // welcome flow uses this when it commits a fresh site
      // id: it ships the templated tab inline so the very
      // first per-tab fetch already has data.
      if (seeded) {
        try {
          await seedTabs(env, body.id, seeded, owner, savedAt);
        } catch (error) {
          if (error instanceof TabTooLargeError) return payloadTooLarge();
          throw error;
        }
      }
      const liveDoc = await getSite(env, body.id);
      if (!clash) console.info('[sites] created', { siteId: body.id, marked: making.markUsed });
      // A genuine create may be the owner's tenth design (docs/specs/014-identity/transactional-email.md #6).
      if (!clash) ctx.waitUntil?.(notifyMilestone(env, owner));
      return json({ site: liveDoc && withSpaceTold(liveDoc, owner, ctx.teams) }, { status: 201 });
    }
  }

  // /api/sites/<id>/tabs
  const tabsOf = itemTabsRequest(request.method, segments, 'sites');
  if (tabsOf) return siteTabs(ctx, tabsOf);

  // /api/sites/<id>
  if (segments.length === 3) {
    const id = segments[2]!;
    if (request.method === 'GET') {
      // Read access is the grant's (docs/specs/013-workspace/share-roles.md): a miss is 404, never 403, so a
      // guessed id can't probe existence.
      const view = parseViewQuery(new URL(request.url), 'site');
      if (view instanceof Response) return view;
      const grant = await gateGrant(ctx, id, null, null, COMMUNITY_CONTENT);
      if (!grant) return notFound();
      const d = await startedSite(ctx, id);
      if (!d) return missingSite(ctx, id);
      // Redacted for every non-owner (redact-site.ts); a Community visitor sees the post's redactions
      // (docs/specs/025-community/community.md); a tab-scoped visitor
      // (docs/specs/013-workspace/tab-scoped-share-links.md) sees the other tabs locked.
      const caller = ctx.resolveOwner();
      const reader = redactSiteForReader(d, caller, ctx.teams);
      // Its space's own read carries the post's state, for the header's Public badge after a reload.
      const seen =
        caller !== null && grant.shareCode === null
          ? { ...reader, communityState: await readSpaceCommunityState(ctx.env) }
          : reader;
      const liveDoc = redactSiteForScope(
        grant.community ? redactSiteForCommunity(reader) : seen,
        grant.tabScope,
      );
      // The overview view (docs/specs/024-agents/site-views.md), after the same gate and scope.
      if (view) return answerOverview(ctx, view, liveDoc, grant.tabScope, grant.community);
      return json({ site: liveDoc });
    }
    if (request.method === 'PUT') {
      // Body: { name?, tabIds?, tabs? }: name renames the site here (the index's title is the editor's own call,
      // or the worker's for an API client); `tabs` (preferred, docs/specs/006-site/tab-folders.md) reorders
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
      const existing = await startedSite(ctx, id);
      if (!existing) return missingSite(ctx, id);
      const order = Array.isArray(body.tabs)
        ? readReorderEntries(body.tabs)
        : Array.isArray(body.tabIds)
          ? readReorderEntries(body.tabIds)
          : undefined;
      if (order === null) return badRequest('invalid tabs');
      // A rename meets the name cap (docs/specs/006-site/name-length.md); a
      // name echoed back unchanged (a reorder) is kept even if it predates it.
      const name =
        typeof body.name === 'string'
          ? capStoredName(body.name, existing.name, 'site')
          : existing.name;
      if (!name) return badRequest('missing name');
      await renameSite(env, id, name, Date.now());
      if (order) await reorderTabs(env, id, order);
      const liveDoc = await getSite(env, id);
      // An agent's rename reaches the open editors (docs/specs/024-agents/agent-changesets.md "Whole-tab saves and tab
      // renames"); an editor sends its own rename to the room itself.
      // A tab order or folder change through this route reaches them the same way (tab-folders.md; agents have no
      // change_tabs, as a site has one tab).
      if (ctx.token && liveDoc && (name !== existing.name || order))
        ctx.waitUntil?.(relaySiteRename(env, id, liveDoc.name, liveDoc.tabs));
      return json({ site: liveDoc ? redactSiteForReader(liveDoc, owner, ctx.teams) : liveDoc });
    }
  }

  // /api/sites/<id>/community: publish to, edit in or remove from Community
  // (docs/specs/025-community/community.md).
  {
    const communityResp = await handleCommunityOwnerRoutes(ctx);
    if (communityResp) return communityResp;
  }

  // /api/sites/<id>/shared-tabs: what a delete leaves behind in other
  // sites (docs/specs/006-site/tab-site-many-to-many.md).
  {
    const sharedTabsResp = await handleSiteSharedTabs(ctx);
    if (sharedTabsResp) return sharedTabsResp;
  }

  const subResp = await handleSiteSubresources(ctx);
  if (subResp) return subResp;

  return notFound();
}
