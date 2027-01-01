// Who a request is from and what it may do with an item: each api's `routes/context.ts` binds this once, and every
// route and room door of that product asks it (each product's docs/specs/013-workspace/share-roles.md). The whole of
// the decision is the index's grant (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Grants"), read here
// and nowhere else. What differs between products is a binding with no default, so a product that leaves one out does
// not compile.

import {
  levelAtLeast,
  lowerLevel,
  type AccessLevel,
} from '@liveworkspace/api-schema/access-levels';
import { objectOrEmpty } from '@liveworkspace/api-kit/request-body';
import type { TeamClaim } from '@liveworkspace/auth-client';
import type { GrantCaller, ItemGrant } from '@liveworkspace/index-app';

/** The per-request context a product's route handlers share. The worker's `fetch` entry (src/index.ts) builds one
 *  after resolving the caller's identity and running the cross-cutting gates (CORS, the write rate limit), then
 *  dispatches on `segments[1]` to the matching `routes/<resource>.ts` handler. Each handler owns every request for its
 *  segment and returns `notFound()` for sub-paths and methods it doesn't recognise. `E` is the env: the Worker's, or
 *  the one inside an item's Durable Object, which reaches the item's content. */
export type ItemRouteContext<E> = {
  request: Request;
  env: E;
  url: URL;
  /** Path split on '/', leading slash stripped: `['api', '<resource>', ...]`. */
  segments: string[];
  /** The verified account id, or null. Routes that must be signed-in only (account deletion, guest to account
   *  migration, teams) read this directly rather than through `resolveOwner`. */
  accountUserId: string | null;
  /** The server-verified account id from EITHER credential: an account access token, or an `lwt_` API token (whose
   *  owner is always an account, docs/specs/015-api/public-api-and-tokens.md). The identity for team-membership
   *  CONTENT access, so a token reaches the same items the app does. Account and team ADMINISTRATION (team mutations,
   *  token management, account deletion, migration) keeps requiring `accountUserId`: a leaked token must not be able
   *  to manage membership or mint further credentials. */
  verifiedUserId: string | null;
  /** The verified `email` claim from the account access token (docs/specs/013-workspace/teams.md), or null when
   *  sign-in is off, the caller is a guest, or the address is not verified. Never read from a header: it drives teams'
   *  invite auto-connection, so it must be unforgeable. */
  accountEmail: string | null;
  /** The caller's id (docs/specs/014-identity/auth-and-guest-access.md): the verified account id, else a verified
   *  guest token's `guest_…` id, else null (a link visitor with no identity). Resolved once in `fetch`. */
  resolveOwner: () => string | null;
  /** The API token the request presented, or null for a signed-in session or a guest. Only a token makes a changeset
   *  an agent's, and a token may never do a whole-tab save (docs/specs/024-agents/agent-changesets.md). Optional so
   *  unit tests can leave it out. Its name and expiry are liveworkspace's answer when it was checked. */
  token?: { id: string; readOnly?: boolean; name?: string | null; expiresAt?: number } | null;
  /** The caller's joined teams, from its token (null for a guest or a token minted before teams were in it). */
  teams?: TeamClaim[] | null;
  /** The browser's own bearer (an access or guest token), passed to the index as it is; null for an API token, a
   *  workbench session and a link visitor with no identity. */
  bearer?: string | null;
  /** The index's grant on the item this request is about: the X-Index-Grant the request carried, checked, or one the
   *  worker fetched for it. It is the whole of who may do what to an item; null or for another item, nothing. */
  grant?: ItemGrant | null;
  /** The item's Community post's link as its room holds it (community-post.ts): a grant through `code` is a
   *  content-only pass while the post is `open`, and no pass at all otherwise (grantOn). Unset outside an item's own
   *  routes, and null for an item with no post. */
  community?: { code: string; open: boolean } | null;
  /** Schedule background work that may outlive the response (email sends). Forwards to the fetch handler's
   *  ExecutionContext.waitUntil. Optional so unit tests can build a context without one; call sites guard with
   *  `ctx.waitUntil?.(...)`. */
  waitUntil?: (promise: Promise<unknown>) => void;
};

/** A workbench session as the choke point resolved it (docs/specs/013-workspace/blueprints/workbench-embeds.md "A
 *  request bearing lvw_"). A product adds what its scopes reach. */
export type WorkbenchSessionContext = {
  sessionId: string;
  ownerId: string;
  tokenId: string;
  pairingId: string;
  tabId: string | null;
  origin: string;
  level: AccessLevel;
  expiresAt: number;
  /** The teams the session's token had joined when it was opened, so the api can ask the index for a team item's
   *  grant on the owner's behalf. Absent: none. */
  teams?: TeamClaim[] | null;
};

/** What a caller holds on an item: a level, the one tab it is confined to
 *  (docs/specs/013-workspace/tab-scoped-share-links.md), and the share code that granted it.
 *
 *  `community` marks a grant through the item's Community post's link (docs/specs/025-community/community.md):
 *  read-only like any view link, and a content-only pass: no realtime room and no comments. */
export type ItemAccess = {
  role: AccessLevel;
  tabScope: string | null;
  shareCode: string | null;
  community: boolean;
};

/** A Community post's link is refused unless the door passes this: the link is a content-only pass, so the item and
 *  its tabs serve it, and comments, history and any door added later do not. Fail closed, like the tab scope. */
export const COMMUNITY_CONTENT = { community: true } as const;
export type GateOptions = { community?: boolean };

/** An item as the refusals read it. */
type LiveItem = { id: string; ownerId: string; teamId: string | null };

export type ItemAccessBindings<C, A extends ItemAccess> = {
  /** The workbench session asking, which holds no more than its own level, or null for every other caller. A product
   *  with no workbench answers null. */
  workbenchOf: (ctx: C) => { level: AccessLevel } | null;
  /** Whether a grant the index marks as reached through a website's link (one-explorer-contracts.md "A site's link")
   *  is the same content-only pass a Community post's link is: no comments, no room, no people. */
  siteLinkIsContentOnly: boolean;
  /** What the product reads beside the access every product has. It may narrow the level and never raise it. */
  narrow: (ctx: C, held: ItemAccess) => A;
  /** The name this product's logs give an item's id. */
  logId: string;
  responses: {
    notFound: () => Response;
    forbidden: () => Response;
    missingAuth: () => Response;
    badRequest: (message: string) => Response;
  };
};

export function createItemAccess<C extends ItemRouteContext<unknown>, A extends ItemAccess>(
  b: ItemAccessBindings<C, A>,
) {
  const { notFound, forbidden, missingAuth, badRequest } = b.responses;

  /** Who the index is asked for on this request's behalf (index-service.ts): an API token's or a workbench session's
   *  account, vouched for with this app's key, or the browser's own bearer (none for a link visitor). */
  function grantCallerOf(ctx: C): GrantCaller {
    // Whose network the index counts a wrong share code or password against.
    const visitor = ctx.request.headers.get('CF-Connecting-IP');
    if (ctx.token || b.workbenchOf(ctx)) {
      const personId = ctx.verifiedUserId ?? ctx.resolveOwner() ?? '';
      return { kind: 'delegate', personId, teams: (ctx.teams ?? []).map((t) => t.id), visitor };
    }
    return { kind: 'bearer', token: ctx.bearer ?? null, visitor };
  }

  function grantOn(ctx: C, itemId: string, opts: GateOptions = {}): A | null {
    const grant = ctx.grant;
    if (!grant || grant.item !== itemId) return null;
    const post = ctx.community ?? null;
    const posted = grant.shareCode !== null && post !== null && grant.shareCode === post.code;
    const community = posted || (b.siteLinkIsContentOnly && grant.site === true);
    // A post hidden after reports, off the Community, or no longer its author's own opens nothing through its link.
    if ((posted && !post.open) || (community && !opts.community)) return null;
    return b.narrow(ctx, {
      // A Community post's link opens to view, whatever the index's link says.
      role: community ? 'view' : lowerLevel(grant.level, b.workbenchOf(ctx)?.level),
      tabScope: grant.tab,
      shareCode: grant.shareCode,
      community,
    });
  }

  /** The ladder (docs/specs/013-workspace/share-roles.md): every level holds everything below it. `tabId` names the
   *  tab the request touches; left off, the request is about the whole item and a tab-scoped grant reaches nothing
   *  there (fail closed, docs/specs/013-workspace/tab-scoped-share-links.md). */
  function holds(
    ctx: C,
    itemId: string,
    needs: AccessLevel,
    tabId: string | undefined,
    opts: GateOptions = {},
  ): boolean {
    const grant = grantOn(ctx, itemId, opts);
    if (!grant || !levelAtLeast(grant.role, needs)) return false;
    return grant.tabScope === null || grant.tabScope === tabId;
  }

  /** The gates every item route runs. The grant carries the whole decision; the owner and team arguments are accepted
   *  and unused. */
  async function gateRead(
    ctx: C,
    itemId: string,
    _itemOwnerId?: string,
    _itemTeamId?: string | null,
    tabId?: string,
    opts: GateOptions = {},
  ): Promise<boolean> {
    return holds(ctx, itemId, 'view', tabId, opts);
  }

  /** The Participant gate: every write a Participant may make beside an Editor (comments, agent presence and what else
   *  the product's share-roles spec lists). A Viewer only looks, so it is refused. */
  async function gateParticipate(
    ctx: C,
    itemId: string,
    _itemOwnerId?: string,
    _itemTeamId?: string | null,
    tabId?: string,
  ): Promise<boolean> {
    return holds(ctx, itemId, 'participate', tabId);
  }

  async function gateEdit(
    ctx: C,
    itemId: string,
    _itemOwnerId?: string,
    _itemTeamId?: string | null,
    tabId?: string,
  ): Promise<boolean> {
    return holds(ctx, itemId, 'edit', tabId);
  }

  /** The level an agent's presence entry shows: the one the gates resolve for its token on the item and tab,
   *  Participant included; a read-only token is a Viewer. */
  function agentLevel(ctx: C, itemId: string, tabId: string, readOnly: boolean): AccessLevel {
    if (readOnly) return 'view';
    if (holds(ctx, itemId, 'edit', tabId)) return 'edit';
    return holds(ctx, itemId, 'participate', tabId) ? 'participate' : 'view';
  }

  /** The caller's grant on an item, scope included, for the doors that narrow what they return to a scoped visitor's
   *  tab rather than refuse them. Null = no access. A Community post's link answers null unless the door passes
   *  `COMMUNITY_CONTENT`. */
  async function gateGrant(
    ctx: C,
    itemId: string,
    _itemOwnerId?: string | null,
    _itemTeamId?: string | null,
    opts: GateOptions = {},
  ): Promise<A | null> {
    return grantOn(ctx, itemId, opts);
  }

  /** Is `ctx` somebody the item is open to as its owner or a member of its space, not through a share link? The
   *  index's grant says so. Only the doors that are the space's own ask (its Community post); who may do what there is
   *  decided by the index and the Community's one rule (@liveworkspace/community rights.ts). */
  function isMemberOfItemSpace(ctx: C, itemId: string): boolean {
    const grant = grantOn(ctx, itemId);
    return ctx.resolveOwner() !== null && grant !== null && grant.shareCode === null;
  }

  /** The resolved caller id, or the 400 to return when no token identifies the caller. */
  function requireOwner(ctx: C): string | Response {
    return ctx.resolveOwner() ?? missingAuth();
  }

  /** The answer for an item id no started item holds: the 404 a never-existing id gets. A trashed item's grant is
   *  answered 410 before here (the item's route module). */
  async function missingItem(_ctx: C, _itemId: string): Promise<Response> {
    return notFound();
  }

  /** A refused request on a tab: 404 when the caller holds a grant on the item (confined to another tab), 403
   *  otherwise. */
  async function deniedOnTab(ctx: C, liveItem: LiveItem): Promise<Response> {
    return grantOn(ctx, liveItem.id) ? notFound() : forbidden();
  }

  /** A refused write to a tab: 404 when the caller's grant is confined to another tab, 403 otherwise. */
  function deniedEdit(ctx: C, itemId: string, tabId: string): Response {
    const grant = grantOn(ctx, itemId);
    return grant && grant.tabScope !== null && grant.tabScope !== tabId ? notFound() : forbidden();
  }

  /** The refusal for a Participant door: no grant, 403; a grant confined to another tab, 404, as deniedOnTab; a grant
   *  whose level is below Participant (a Viewer), 403. */
  async function deniedParticipate(ctx: C, liveItem: LiveItem, tabId?: string): Promise<Response> {
    const grant = grantOn(ctx, liveItem.id);
    if (grant && grant.tabScope !== null && grant.tabScope !== tabId) return notFound();
    if (grant) {
      console.info('[access-levels] participation refused', { [b.logId]: liveItem.id, tabId });
    }
    return forbidden();
  }

  /** The request's JSON body as an object, or the 400 to return: `invalid json` when it doesn't parse, `expected a
   *  JSON object` when it parses to anything but a plain object. */
  async function readBody(ctx: C): Promise<Record<string, unknown> | Response> {
    try {
      const body: unknown = await ctx.request.json();
      return typeof body === 'object' && body !== null && !Array.isArray(body)
        ? (body as Record<string, unknown>)
        : badRequest('expected a JSON object');
    } catch {
      return badRequest('invalid json');
    }
  }

  return {
    grantCallerOf,
    grantOn,
    gateRead,
    gateParticipate,
    gateEdit,
    agentLevel,
    gateGrant,
    isMemberOfItemSpace,
    requireOwner,
    missingItem,
    deniedOnTab,
    deniedEdit,
    deniedParticipate,
    readBody,
  };
}

/** A body whose every field is optional: the JSON object, or `{}` for an empty, unparseable or non-object body
 *  (`null`, a string, an array), so reading a field off it never throws. An absent body is the documented default on
 *  these routes, so anything that is not an object reads the same way. */
export async function readOptionalBody(request: Request): Promise<Record<string, unknown>> {
  return objectOrEmpty(await request.json().catch(() => null));
}
