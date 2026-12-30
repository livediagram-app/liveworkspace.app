// The component library over REST (docs/specs/009-elements/components.md "Sharing, collaboration and storage";
// docs/specs/015-api/api.md):
//   GET /api/sites/<id>/components                 the mains the caller may see
//   PUT /api/sites/<id>/components/<componentId>   make (or replace) one main
// A write needs an edit grant (a tab-scoped Editor too, on a new main or one only its own tab draws) and an editor: a
// component is made of drawn elements, so an API token's is refused in words that point to change_site
// (docs/specs/024-agents/site-for-agents.md "No drawn elements"), as is a PATCH, which only agents sent. Each stored
// write is announced to the room as a `component` system op.

import {
  componentWithinBytes,
  isValidCanvasComponent,
  type CanvasComponent,
} from '@livesites/design';
import {
  NO_ELEMENT_COMPONENTS_WORDS,
  type ComponentResponse,
  type ComponentsResponse,
} from '@livesites/api-schema';
import { redactCommentAuthorIds } from '../comments';
import { mainsForReader } from '../component-redact';
import { readSiteMeta, type SiteMeta } from '../site-room/site-content';
import {
  componentRefAddStatements,
  componentTabIds,
  componentTabUse,
  putComponent,
  readComponentRow,
  readComponents,
  touchSiteSaved,
} from '../db/components';
import {
  badRequest,
  conflict,
  elementsRetired,
  forbidden,
  json,
  missingAuth,
  notFound,
  payloadTooLarge,
} from '../responses';
import { relayComponent } from '../room-client';
import {
  COMMUNITY_CONTENT,
  gateEdit,
  gateGrant,
  grantOn,
  missingSite,
  readBody,
  requireOwner,
  type SiteAccess,
  type SiteRouteContext,
} from './context';

/** Null when the path is not a component route. */
export async function handleComponentRoutes(ctx: SiteRouteContext): Promise<Response | null> {
  const { request, segments } = ctx;
  if (segments[1] !== 'sites' || segments[3] !== 'components') return null;
  const list = segments.length === 4 && request.method === 'GET';
  const put = segments.length === 5 && request.method === 'PUT';
  const patch = segments.length === 5 && request.method === 'PATCH';
  if (!list && !put && !patch) return null;
  const id = segments[2]!;
  // A read needs only a grant: a link visitor with no identity (a site shown as an Embed in a frame) reads the
  // mains with its share code alone, so its instances draw (docs/specs/015-api/api.md). Every write needs a caller.
  const caller = ctx.resolveOwner();
  if (list) {
    if (caller === null && !grantOn(ctx, id, COMMUNITY_CONTENT)) return missingAuth();
    const meta = await readSiteMeta(ctx.env, id);
    if (!meta) return missingSite(ctx, id);
    return handleList(ctx, id, meta, caller);
  }
  const owner = requireOwner(ctx);
  if (owner instanceof Response) return owner;
  const meta = await readSiteMeta(ctx.env, id);
  if (!meta) return missingSite(ctx, id);
  // An edit grant, design-wide or confined to one tab (that tab names itself as the one the write is about).
  const grant = grantOn(ctx, id);
  if (!(await gateEdit(ctx, id, meta.ownerId, meta.teamId, grant?.tabScope ?? undefined))) {
    return forbidden();
  }
  if (patch || ctx.token) {
    console.info('[components] elements-retired', { siteId: id, method: request.method });
    return elementsRetired(NO_ELEMENT_COMPONENTS_WORDS);
  }
  const writer: Writer = { siteId: id, componentId: segments[4]!, meta, owner, grant: grant! };
  return handlePut(ctx, writer);
}

type Writer = {
  siteId: string;
  componentId: string;
  meta: SiteMeta;
  owner: string;
  grant: SiteAccess;
};

async function handleList(
  ctx: SiteRouteContext,
  id: string,
  meta: SiteMeta,
  owner: string | null,
): Promise<Response> {
  // Instances draw for every reader, a Community visitor's too.
  const grant = await gateGrant(ctx, id, meta.ownerId, meta.teamId, COMMUNITY_CONTENT);
  if (!grant) return notFound();
  // A tab-scoped link reads only the mains its tab uses (docs/specs/013-workspace/tab-scoped-share-links.md).
  const mains = await readComponents(
    ctx.env,
    grant.tabScope === null ? {} : { tabIds: [grant.tabScope] },
  );
  const body: ComponentsResponse = { components: forReader(mains, grant, owner, meta) };
  return json(body, { headers: { 'Cache-Control': 'private, no-store' } });
}

async function handlePut(ctx: SiteRouteContext, w: Writer): Promise<Response> {
  const read = await readBody(ctx);
  if (read instanceof Response) return read;
  const stored = await readComponentRow(ctx.env, w.componentId);
  // Stored or not: another tab may already draw a main nothing has stored yet (placed a moment ago, or pasted). And a
  // stored main replaced must be one its tab uses: one no tab draws is not the scoped writer's to replace.
  if (await outOfScope(ctx, w, { madeHere: stored === null })) return forbidden();
  const main: Record<string, unknown> = { ...read, updatedAt: stampAfter(stored?.main) };
  if (!isValidCanvasComponent(main) || main.id !== w.componentId) {
    return badRequest('invalid component');
  }
  if (!componentWithinBytes(main)) return payloadTooLarge();
  if (!(await putComponent(ctx.env, main))) return conflict('too_many_components');
  // A scoped Editor's new main is its tab's from now (components.md "Writes"): it may rename or edit it before its
  // tab saves the instance, and that save keeps the instance. The tab's next save replaces the refs with its body's.
  const scope = w.grant.tabScope;
  if (scope !== null && stored === null) {
    await Promise.all(
      componentRefAddStatements(ctx.env, scope, [w.componentId]).map((s) => s.run()),
    );
  }
  return answerStored(ctx, w, main);
}

// After a stored write: the site's last save moves (its preview, Drive file and listing follow), the room hears the
// main with the tabs that use it, and the writer gets it back as stored.
async function answerStored(
  ctx: SiteRouteContext,
  w: Writer,
  main: CanvasComponent,
): Promise<Response> {
  await touchSiteSaved(ctx.env, w.siteId, Date.now());
  const tabIds = await componentTabIds(ctx.env, main.id);
  // Comment author ids never reach the room (as opForTheWire strips them from every other op).
  const wire = { ...main, elements: redactCommentAuthorIds(main.elements, null) };
  await relayComponent(ctx.env, w.siteId, { kind: 'component', component: wire, tabIds });
  const body: ComponentResponse = { component: forReader([main], w.grant, w.owner, w.meta)[0]! };
  return json(body);
}

// A tab-scoped writer asking about a main outside its tab: one some other tab draws, or (unless it is making it) one
// its own tab does not use, such as a library main no tab draws (components.md "Writes").
async function outOfScope(
  ctx: SiteRouteContext,
  w: Writer,
  opts: { madeHere: boolean } = { madeHere: false },
): Promise<boolean> {
  const scope = w.grant.tabScope;
  if (scope === null) return false;
  const use = await componentTabUse(ctx.env, w.componentId, scope);
  return use.elsewhere || (!use.here && !opts.madeHere);
}

// The time a write stores: now, or just after the stored main's when the clock is behind it, so a later write always
// carries the later `updatedAt` (what a shared tab's take and an editor compare).
function stampAfter(main: CanvasComponent | undefined): number {
  const now = Date.now();
  return main && main.updatedAt >= now ? main.updatedAt + 1 : now;
}

function forReader(
  mains: readonly CanvasComponent[],
  grant: SiteAccess,
  owner: string | null,
  meta: SiteMeta,
): CanvasComponent[] {
  return mainsForReader(mains, {
    community: grant.community,
    // A reader with no identity is nobody: every author id is blanked, as for anyone but the owner.
    redactFor: owner !== null && owner === meta.ownerId ? null : owner,
    ...(owner === null ? { anonymous: true } : {}),
    role: grant.role,
  });
}
