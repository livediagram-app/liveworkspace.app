// /api/<items>/<id>/room-ticket and /ws: joining an item's realtime room (each product's docs/specs/015-api/api.md
// "Realtime model"). The index's grant is the whole admission (liveworkspace/docs/specs/004-index/
// one-explorer-contracts.md "Grants"): the upgrade carries it as `?t=` (@liveworkspace/index-app's room tickets), the
// worker checks it offline and stamps what it says on the headers only it can set, and the room asks for a fresh one
// before it lapses.
//
// Each api's `routes/<item>-room-routes.ts` binds this once. Every check is made here, in one order; what differs
// between products is a binding with no default.

import {
  COLLAB_KEY_HEADER,
  collabKeyFor,
  REACTION_PERSON_HEADER,
  reactionPersonFor,
} from '@liveworkspace/api-kit/collab-key';
import { personTagFor } from '@liveworkspace/api-kit/person-tag';
import { GRANT_ISSUED_HEADER, grantIssuedMs } from '@liveworkspace/api-kit/room-link-changes';
import {
  lowerLevel,
  type AccessLevel,
  type RoomTicketResponse,
} from '@liveworkspace/api-schema/access-levels';
import {
  linkCodeOf,
  openRoomTicket,
  putAwayGate,
  requestedRoomCap,
  roomTicketLevel,
  sealRoomTicket,
  standingOfGrant,
  ticketPutAwayGate,
  type GrantCaller,
  type IndexService,
  type ItemGrant,
  type PutAwayAnswers,
  type RoomTicket,
} from '@liveworkspace/index-app';
import type { ItemRouteContext } from './access';

/** The workbench session asking for a ticket, as the product's context holds it. */
type RoomWorkbench = {
  level: AccessLevel;
  pairingId: string;
  scope: string;
  ownerId: string;
  sessionId: string;
};

/** What a room says of itself to the worker. */
type RoomStub = {
  standingRefusal: (
    grant: ReturnType<typeof standingOfGrant>,
  ) => Promise<Parameters<typeof putAwayGate>[0]>;
};

/** A session let into the room, as the product's own stamps read it. */
export type JoiningSession<E> = {
  env: E;
  itemId: string;
  request: Request;
  claims: RoomTicket['claims'];
  role: AccessLevel;
  /** The account or guest it is, or null for a link visitor with no identity. */
  person: string | null;
  /** A view-only ticket's cap; null for every other. */
  cap: RoomTicket['cap'];
};

export type RoomRouteBindings<C extends ItemRouteContext<unknown>> = {
  /** The header naming the room's item (`X-Verified-Document`). */
  itemHeader: string;
  indexService: IndexService;
  resolveGrant: (ctx: C, itemId: string) => Promise<ItemGrant | null | Response>;
  grantCallerOf: (ctx: C) => GrantCaller;
  room: (env: C['env'], itemId: string) => RoomStub;
  /** Hands the upgrade to the item's room. */
  join: (env: C['env'], itemId: string, request: Request) => Promise<Response>;
  /** Whether `code` is the item's Community post's: a Community visitor never joins its author's room. */
  isCommunityCode: (env: C['env'], itemId: string, code: string | null) => Promise<boolean>;
  /** The code a joining session is checked by: `shareCode` is the grant's own `link` claim, cut to what a header
   *  holds, else the link its visitor came by. */
  communityCodeOf: (session: {
    link: string | undefined;
    linkCode: string | null;
    shareCode: string | null;
  }) => string | null;
  /** Whether a website's link (one-explorer-contracts.md "A site's link") is refused as a Community visitor is. */
  refusesSiteLink: boolean;
  /** The workbench session asking, or null for every other caller. A product with no workbench answers null. */
  workbenchOf: (ctx: C) => RoomWorkbench | null;
  /** Whether a ticket may be asked for view-only (`?cap=view`); a product that says no reads no cap. */
  capsTickets: boolean;
  /** A Participant's adder key (docs/specs/013-workspace/share-roles.md "Integrity"): what the room stamps on the
   *  stickies and text it adds, so its editor knows which are its own. Null in a product whose Participants add none:
   *  its room reads no such header. */
  adderKeyFor: ((itemId: string, person: string) => Promise<string>) | null;
  /** Whether an account holds this id: not a guest, not a link visitor. */
  isAccount: (person: string) => boolean;
  /** The headers only this product's room reads, each with a value whatever the client sent. */
  stamps: (session: JoiningSession<C['env']>) => Promise<Record<string, string>>;
  noteTokenRoom: (
    env: C['env'],
    input: { ownerId: string; tokenId: string; itemId: string; until: number },
  ) => Promise<void>;
  noteWorkbenchRoom: (env: C['env'], workbench: RoomWorkbench, itemId: string) => Promise<unknown>;
  putAwayAnswers: PutAwayAnswers;
  responses: {
    json: (body: unknown, init?: ResponseInit) => Response;
    badRequest: (message: string) => Response;
    forbidden: (reason?: string) => Response;
    notFound: () => Response;
    trashed: () => Response;
  };
};

/** What the index's calls read of an env, as every product's holds it. */
type IndexEnv = Parameters<typeof openRoomTicket>[1];

export function createRoomRoutes<C extends ItemRouteContext<IndexEnv>>(b: RoomRouteBindings<C>) {
  const { json, badRequest, forbidden, notFound, trashed } = b.responses;

  const adderKeyOf = async (
    itemId: string,
    role: AccessLevel,
    person: string | null,
  ): Promise<string | null> =>
    b.adderKeyFor && role === 'participate' && person ? b.adderKeyFor(itemId, person) : null;

  /** Work off the response's path where the request can outlive it, and before the answer where it cannot. */
  async function offThePath(ctx: C, work: Promise<unknown>): Promise<void> {
    if (ctx.waitUntil) ctx.waitUntil(work);
    else await work;
  }

  /** Null when the request isn't a room route. */
  async function handleRoomRoutes(ctx: C): Promise<Response | null> {
    const { request, segments } = ctx;
    if (segments.length !== 4) return null;
    const id = segments[2]!;
    if (segments[3] === 'room-ticket' && request.method === 'POST') return mintTicket(ctx, id);
    if (segments[3] === 'ws' && request.method === 'GET') return joinRoom(ctx, id);
    return null;
  }

  /** POST /api/<items>/<id>/room-ticket: the ticket for the grant the request carries (an editor's) or one fetched for
   *  a caller that holds none of its own (an API token's CLI, a workbench session, the MCP server's interactive view),
   *  and the caller's own adder key. It says nothing about anybody else. */
  async function mintTicket(ctx: C, id: string): Promise<Response> {
    const { request, env, url } = ctx;
    // `?cap=view` (api.md): a view-only ticket, the MCP view's (mcp-server.md "Live updates").
    const cap = b.capsTickets ? requestedRoomCap(url) : null;
    if (cap === 'invalid') return badRequest('invalid_cap');
    const grant = await b.resolveGrant(ctx, id);
    if (grant instanceof Response) return grant;
    if (!grant) return notFound();
    // A grant this worker fetched and keeps, from before the item was archived or trashed: its room says so, and the
    // grant is dropped (Work Tracker 1323).
    const away = await ticketPutAwayGate(
      b.indexService,
      request,
      b.grantCallerOf(ctx),
      grant,
      (stamp) => b.room(env, id).standingRefusal(stamp),
      b.putAwayAnswers,
    );
    if (away) return away;
    // An item in the Trash opens no room (docs/specs/013-workspace/trash.md): its owner and team are told why.
    if (grant.trashed) return trashed();
    if ((b.refusesSiteLink && grant.site) || (await b.isCommunityCode(env, id, grant.shareCode))) {
      return forbidden('community_link');
    }
    const workbench = b.workbenchOf(ctx);
    // The caller's own level, and the level the ticket admits at: view for a view-only ticket.
    const own = lowerLevel(grant.level, workbench?.level);
    // The API token minting it (an MCP server's live view, a CLI), outside a workbench session (whose pairing closes
    // with its token already): sealed into the ticket, so revoking the token closes the sockets it opens.
    const token = workbench ? null : (ctx.token?.id ?? null);
    // A workbench session is sealed to its pairing at its own cap (held to view when it asks for a view-only ticket);
    // a view-only ticket otherwise is the grant sealed with the cap alone, so its holder never has the grant bare; a
    // token's ticket carries the token, with the cap it asked for or none.
    const ticket = await sealRoomTicket(
      env,
      grant.token,
      workbench
        ? { pairing: workbench.pairingId, cap: cap ?? workbench.level }
        : cap || token
          ? { pairing: null, cap, token }
          : null,
    );
    // ...and liveworkspace notes the room against the token until the ticket's grant lapses, which is how a revoke
    // finds the rooms to close without asking every item (public-api-and-tokens.md "Revoking a token").
    const owner = token ? ctx.resolveOwner() : null;
    if (token && owner) {
      const until = grant.exp * 1000;
      await offThePath(
        ctx,
        b.noteTokenRoom(env, { ownerId: owner, tokenId: token, itemId: id, until }),
      );
    }
    // A workspace session joins many rooms; each is recorded at liveworkspace, off the response's path, so ending its
    // access closes them all (WB55).
    if (workbench?.scope === 'workspace') {
      await offThePath(ctx, b.noteWorkbenchRoom(env, workbench, id));
    }
    const person = linkCodeOf(grant.sub) ? null : grant.sub;
    const adderKey = await adderKeyOf(id, cap ?? own, person);
    const answer: RoomTicketResponse = adderKey ? { ticket, adderKey } : { ticket };
    // A view-only ticket's holder cannot read the grant inside, so the answer says when it lapses, and the caller's own
    // level (a read-only token's is view whatever the grant says). The ticket admits at view either way.
    if (cap) {
      answer.expiresAt = grant.exp * 1000;
      answer.level = ctx.token?.readOnly ? 'view' : own;
    }
    return json(answer);
  }

  async function joinRoom(ctx: C, id: string): Promise<Response> {
    const { request, env, url } = ctx;
    const opened = await openRoomTicket(b.indexService, env, url.searchParams.get('t'), id);
    if (!opened) return forbidden();
    const { claims, workbench, token, cap } = opened;
    if (claims.trashed) return trashed();
    // A grant from before the item was archived or trashed (whose sessions closed then) joins as nothing, as every
    // REST request on it is refused (room-rpc, Work Tracker 1323): the room says where the item stands now.
    const away = putAwayGate(
      await b.room(env, id).standingRefusal(standingOfGrant(claims)),
      b.putAwayAnswers,
    );
    if (away) return away;
    // The grant's level, held to a workbench session's sealed cap or a view-only ticket's.
    const role: AccessLevel = roomTicketLevel(opened);
    const linkCode = linkCodeOf(claims.sub);
    const person = linkCode ? null : claims.sub;
    // The share code a session came in by, from the grant the index signed (its `link` claim, set for a person who
    // opened a link as for a link visitor), never from the upgrade URL, which is the client's to change. Revoking the
    // link closes exactly its sockets.
    const shareCode = claims.link?.slice(0, 64) || linkCode;
    // The grant's own `link` claim names the post's code for a signed-in person who opened it too.
    const code = b.communityCodeOf({ link: claims.link, linkCode, shareCode });
    if ((b.refusesSiteLink && claims.site) || (await b.isCommunityCode(env, id, code))) {
      return forbidden('community_link');
    }
    const own = b.stamps({ env, itemId: id, request, claims, role, person, cap });
    const forwarded = new Request(request);
    // Every trust header is stamped UNCONDITIONALLY: `new Request` copies the client's own headers, and the room
    // believes whatever arrives under these names (room-session.ts).
    const stamp = (name: string, value: string) => forwarded.headers.set(name, value);
    stamp('X-Verified-Role', role);
    stamp('X-Verified-Tab-Scope', claims.tab ?? '');
    stamp('X-Verified-Share-Code', shareCode ?? '');
    // The person tag (docs/specs/024-agents/agent-changesets.md, CS39): how the room tells one person's sessions from
    // everyone else's without holding their id. Empty = none.
    stamp('X-Verified-Person', person ? await personTagFor(id, person) : '');
    // The session's collab key (docs/specs/013-workspace/share-roles.md "The collab key"): derived from the person,
    // never read from the request. Empty for a link visitor: the room mints one for that socket.
    stamp(COLLAB_KEY_HEADER, person ? await collabKeyFor(person) : '');
    // And the person the room stamps on this session's reactions (docs/specs/012-collaboration/comment-reactions.md).
    stamp(REACTION_PERSON_HEADER, person ? await reactionPersonFor(person) : '');
    // Whether an account holds this session: only such a session may put a Google picture on the roster, and only such
    // a session is sent the pictures on it (liveworkspace/docs/specs/003-accounts/accounts.md "Profile pictures").
    stamp('X-Verified-Account', person && b.isAccount(person) ? '1' : '0');
    stamp('X-Verified-Workbench-Pairing', workbench?.pairing ?? '');
    // The API token whose ticket this is (public-api-and-tokens.md "Revoking a token"), so revoking it closes the
    // socket. Empty for every other session, over whatever the client sent.
    stamp('X-Verified-Api-Token', token ?? '');
    stamp('X-Verified-Adder', (await adderKeyOf(id, role, person)) ?? '');
    stamp(b.itemHeader, id);
    // When the grant lapses (epoch seconds): the room asks for a fresh one before then, and drops the socket after.
    stamp('X-Verified-Grant-Exp', String(claims.exp));
    // When the grant was signed (epoch ms): a link changed since turns the join away (room-link-changes.ts).
    stamp(GRANT_ISSUED_HEADER, String(grantIssuedMs(claims)));
    for (const [name, value] of Object.entries(await own)) stamp(name, value);
    return b.join(env, id, forwarded);
  }

  return handleRoomRoutes;
}

/** The item's owner and team as the index has them now, under the names a product's room reads them by: the room keeps
 *  its copy in line (@liveworkspace/index-app item-head.ts). */
export const ownerStamps = (
  claims: RoomTicket['claims'],
  names: { owner: string; team: string },
): Record<string, string> => ({
  [names.owner]: claims.owner ?? '',
  [names.team]: claims.team ?? '',
});
