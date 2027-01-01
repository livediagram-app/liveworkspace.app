// /api/<items> in the worker, before the item's own Durable Object: the list and the index's doors (delete, copy,
// share) are answered from the index (index-routes.ts); the realtime room's ticket and upgrade by room-routes.ts;
// everything else about one item, a create included, runs inside that item's Durable Object (each product's
// docs/specs/015-api/api.md "Storage"), with the caller's identity and the index's grant as settled here
// (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Grants"). What an item answers of itself is each
// product's `routes/<items>.ts`, which binds this once.

import { capStoredName } from '@liveworkspace/api-kit/stored-name';
import { readMarkUsed } from '@liveworkspace/api-schema/creation-use';
import {
  ITEM_GRANT_HEADER,
  createItemGrant,
  dropRefusedCreate,
  forgetPutAwayGrant,
  itemAgentOf,
  itemSourceOf,
  itemTabsOf,
  itemTabsResponse,
  linkCodeOf,
  type GrantCaller,
  type IndexService,
  type ItemCreateRequest,
  type ItemGrant,
} from '@liveworkspace/index-app';
import type { IndexClient } from '@liveworkspace/index-client';
import type { GateOptions, ItemAccess, ItemRouteContext } from './access';

type IndexEnv = Parameters<typeof createItemGrant>[1];
type Door<C> = (ctx: C) => Promise<Response | null>;

// The longest item id the worker names a Durable Object by. Ids are UUIDs; this only stops a hostile create from naming
// objects with megabyte ids.
const MAX_ITEM_ID = 200;

export type ItemDoorBindings<C extends ItemRouteContext<IndexEnv>, D extends C> = {
  /** The path's second segment and the name its logs go by (`designs`), and what an answer names one (`design`). */
  collection: string;
  noun: string;
  responses: {
    json: (body: unknown, init?: ResponseInit) => Response;
    badRequest: (message: string) => Response;
    notFound: () => Response;
  };
  /** Whether the request is already inside an item's Durable Object, and what answers it there. */
  isInItem: (ctx: C) => ctx is D;
  answerInItem: (ctx: D) => Promise<Response>;
  /** The doors answered in the worker, asked in this order. */
  handleList: (ctx: C) => Promise<Response>;
  doors: readonly Door<C>[];
  requireOwner: (ctx: C) => string | Response;
  readBody: (ctx: C) => Promise<Record<string, unknown> | Response>;
  indexService: IndexService;
  indexFor: (env: C['env'], caller: GrantCaller) => IndexClient | null;
  grantCallerOf: (ctx: C) => GrantCaller;
  resolveGrant: (ctx: C, itemId: string) => Promise<ItemGrant | null | Response>;
  agentHeaders: Parameters<typeof itemAgentOf>[2];
  /** Hands the request to the item's Durable Object, as the caller and the grant settled here (`ctx.grant`). */
  route: (ctx: C, itemId: string) => Promise<Response>;
  /** Whether a rename by this caller is the index's title too, for the worker to send there: an API client's. The
   *  editor renames there itself. */
  renamesAtIndex: (ctx: C) => boolean;
  /** The intent a create asks for as the index keeps it, one word for filters and defaults; with none given, what its
   *  seeded tabs supply. A Response refuses the create before the index makes anything. */
  intentOf: (body: Record<string, unknown>, itemId: string) => string | null | Response;
};

export function createItemDoors<C extends ItemRouteContext<IndexEnv>, D extends C>(
  b: ItemDoorBindings<C, D>,
) {
  const { json, badRequest, notFound } = b.responses;
  const idKey = `${b.noun}Id`;

  return async function handleItems(ctx: C): Promise<Response> {
    const { request, segments } = ctx;
    if (segments[1] !== b.collection) return notFound();
    if (b.isInItem(ctx)) return b.answerInItem(ctx);
    if (segments.length === 2 && request.method === 'GET') return b.handleList(ctx);
    for (const door of b.doors) {
      const answered = await door(ctx);
      if (answered) return answered;
    }
    return segments.length === 2 ? create(ctx) : forward(ctx);
  };

  /** A create names its item in the body, read here from a copy so the request goes on whole. */
  async function create(ctx: C): Promise<Response> {
    const { request, env } = ctx;
    if (request.method !== 'POST') return notFound();
    const read = await b.readBody({ ...ctx, request: request.clone() as Request });
    if (read instanceof Response) return read;
    const owner = b.requireOwner(ctx);
    if (owner instanceof Response) return owner;
    const { id: named, name } = read;
    if (typeof named !== 'string' || !named || typeof name !== 'string') {
      return badRequest('missing id/name');
    }
    const id = named;
    if (id.length > MAX_ITEM_ID) return notFound();
    if (request.headers.get(ITEM_GRANT_HEADER)) {
      const grant = await b.resolveGrant(ctx, id);
      return grant instanceof Response ? grant : send(ctx, id, grant);
    }
    // An API client's create: the worker makes the index's item for it, under the id it minted, and opens the item with
    // the grant that comes back. The id already taken is the same client re-committing its own item: its grant decides.
    const asked = createRequestOf(read, id, name);
    if (asked instanceof Response) return asked;
    const made = await createItemGrant(
      b.indexService,
      env,
      request,
      b.grantCallerOf(ctx),
      id,
      // The agent an API client's create was made by, for History (Work Tracker 1381).
      { ...asked, agent: itemAgentOf(request, ctx.token, b.agentHeaders) ?? undefined },
      (body, status) => json(body, { status }),
    );
    if (made instanceof Response) return made;
    // The index made the item now: a making (an id it already held is a re-commit, which is none).
    const item = made?.item ?? null;
    const res = await send(ctx, id, made?.grant ?? null, item !== null);
    if (!item || res.status !== 201) return res;
    // Making it is a use for the caller (docs/specs/015-api/api.md "Marking a design used"), recorded at the index beside
    // the create as the editor records its own; never waited on. The room's 400 for a markUsed that is not a boolean
    // made nothing, so it records nothing.
    const making = readMarkUsed(read.markUsed);
    if (making.ok && making.markUsed) {
      atIndex(
        ctx,
        (client) => client.recordOpen(id, null),
        `[${b.collection}] use not recorded`,
        id,
      );
    }
    // An API client's create answers where the index filed it (the MCP names the folder it landed in).
    const answer = await res.json<Record<string, object | null | undefined>>();
    const stored = answer[b.noun];
    if (stored) {
      answer[b.noun] = { ...stored, folderId: item.folderId, teamId: item.teamId };
    }
    return json(answer, { status: 201 });
  }

  /** A request about one item, with the index's grant on it. */
  async function forward(ctx: C): Promise<Response> {
    const { request, segments } = ctx;
    const id = segments[2];
    if (!id || id.length > MAX_ITEM_ID) return notFound();
    const grant = await b.resolveGrant(ctx, id);
    let renamedTo: string | null = null;
    if (segments.length === 3 && request.method === 'PUT' && b.renamesAtIndex(ctx)) {
      const body = await b.readBody({ ...ctx, request: request.clone() as Request });
      if (!(body instanceof Response) && typeof body.name === 'string') renamedTo = body.name;
    }
    if (grant instanceof Response) return grant;
    const res = await send(ctx, id, grant);
    const title = renamedTo !== null && res.ok ? capStoredName(renamedTo, null, b.noun) : '';
    if (title) {
      atIndex(ctx, (client) => client.updateItem(id, { title }), '[index] rename failed', id);
    }
    return res;
  }

  async function send(
    ctx: C,
    id: string,
    grant: ItemGrant | null,
    // Whether the index made the item for this create, to purge it when the room refuses the create.
    madeNow = false,
  ): Promise<Response> {
    const { request, env } = ctx;
    const res = await b.route({ ...ctx, grant }, id);
    if (madeNow) {
      await dropRefusedCreate(b.indexService, env, b.grantCallerOf(ctx), id, res.status);
    }
    // A grant the room refused as put away is dropped, so the next call asks the index (Work Tracker 1323).
    forgetPutAwayGrant(b.indexService, request, b.grantCallerOf(ctx), id, res);
    return res;
  }

  /** A call to the index beside the answer: never waited on, and logged when it fails. */
  function atIndex(
    ctx: C,
    call: (client: IndexClient) => Promise<unknown>,
    failed: string,
    id: string,
  ): void {
    const client = b.indexFor(ctx.env, b.grantCallerOf(ctx));
    if (!client) return;
    ctx.waitUntil?.(
      call(client).catch((err: unknown) => {
        console.warn(failed, { [idKey]: id, error: String(err) });
      }),
    );
  }

  /** What an API client's create (a create that carries no grant) asks the index for: the item's title, where it is
   *  filed (a folder or team named, else the index's default for its intent), its intent and provenance. */
  function createRequestOf(
    body: Record<string, unknown>,
    itemId: string,
    name: string,
  ): ItemCreateRequest | Response {
    const intent = b.intentOf(body, itemId);
    if (intent instanceof Response) return intent;
    const title = capStoredName(name, null, b.noun) || undefined;
    const { folderId, teamId } = body;
    return {
      ...(title ? { title } : {}),
      // Left out, the index files it by its intent's default folder; a folder or team named is where it goes.
      ...(typeof folderId === 'string' || folderId === null ? { folderId } : {}),
      // Null is the caller's own space, on purpose; left out, it is their default space.
      ...(typeof teamId === 'string' || teamId === null ? { teamId } : {}),
      intent,
      source: itemSourceOf(body.source),
    };
  }
}

/** What an item started on its first read is, before anything is written in it. */
export type StartedItem = {
  name: string;
  ownerId: string;
  teamId: string | null;
  savedAt: number;
  createdAt: number;
};

/** An item the index knows (the caller holds its grant) that nothing has started yet (a copy, or an item made in the
 *  Explorer and opened before its content was written) starts on its first read, as the owner the grant names (the index
 *  decides the owner). Null when there is no grant to start it with, or no owner to start it as. */
export const createItemStart =
  <C extends ItemRouteContext<unknown>, Item>(b: {
    collection: string;
    idKey: string;
    getItem: (env: C['env'], itemId: string) => Promise<Item | null>;
    init: (env: C['env'], itemId: string, item: StartedItem) => Promise<unknown>;
    /** Whether a grant from before the index named the owner starts the item as a signed-in person who came in through a
     *  share link. A link visitor with no identity never is. */
    startsAsLinkPerson: boolean;
    notifyMilestone: (env: C['env'], ownerId: string) => Promise<unknown>;
  }) =>
  async (ctx: C, id: string): Promise<Item | null> => {
    const found = await b.getItem(ctx.env, id);
    if (found) return found;
    const grant = ctx.grant;
    if (!grant || grant.item !== id) return null;
    const visitor = linkCodeOf(grant.sub) || (!b.startsAsLinkPerson && grant.shareCode);
    const ownerId = grant.owner ?? (visitor ? null : grant.sub);
    if (!ownerId) return null;
    const now = Date.now();
    await b.init(ctx.env, id, {
      name: 'Untitled',
      ownerId,
      teamId: grant.team,
      savedAt: now,
      createdAt: now,
    });
    console.info(`[${b.collection}] started on open`, { [b.idKey]: id });
    if (ownerId === grant.sub) ctx.waitUntil?.(b.notifyMilestone(ctx.env, ownerId));
    return b.getItem(ctx.env, id);
  };

/** /api/<items>/<id>/tabs: the item's tabs alone (`{ tabs: [{ id, name, kind }] }`), for the Share dialog's tab picker on
 *  liveworkspace.app (@liveworkspace/index-app tabs.ts), gated by the grant like a read. A tab's share link sees its own
 *  tab alone. Read from the tab rows, never their content. */
export const createItemTabs =
  <C extends ItemRouteContext<unknown>>(b: {
    gateGrant: (
      ctx: C,
      itemId: string,
      ownerId?: string | null,
      teamId?: string | null,
      opts?: GateOptions,
    ) => Promise<ItemAccess | null>;
    /** What the door passes the gate: `COMMUNITY_CONTENT` where a Community visitor may list the tabs, `{}` where not. */
    passes: GateOptions;
    readTabs: (env: C['env'], itemId: string) => Promise<Parameters<typeof itemTabsOf>[0]>;
    isStarted: (env: C['env'], itemId: string) => Promise<boolean>;
    notFound: () => Response;
    corsHeaders: Parameters<typeof itemTabsResponse>[1];
  }) =>
  async (ctx: C, id: string): Promise<Response> => {
    const grant = await b.gateGrant(ctx, id, null, null, b.passes);
    if (!grant) return b.notFound();
    const rows = await b.readTabs(ctx.env, id);
    if (rows.length === 0 && !(await b.isStarted(ctx.env, id))) return b.notFound();
    return itemTabsResponse(itemTabsOf(rows, grant.tabScope), b.corsHeaders);
  };
