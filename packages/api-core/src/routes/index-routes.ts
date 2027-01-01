// The item list and the item doors that are the index's (to the Trash, a copy, a share link, Archived, another
// folder), for API clients (index-adapters.ts): GET /api/<items>, DELETE /api/<items>/:id,
// POST /api/<items>/:id/copy, /share, /archive, /unarchive and /move (GET too). Who may do each is the index's to
// answer, as the caller reaches it. Each api's `routes/<item>-index-routes.ts` binds this once.

import { clientRateKey } from '@liveworkspace/api-kit/client-ip';
import { capStoredName } from '@liveworkspace/api-kit/stored-name';
import { purgeAtHeaders } from '@liveworkspace/api-schema/trash';
import {
  applyShareSignIn,
  archiveDoorOf,
  listAskedOf,
  moveDoorOf,
  shareAccessOf,
  shareLinkAskedOf,
  shareSignInAskedOf,
  throughArchiveDoor,
  throughMoveDoor,
} from '@liveworkspace/index-app';
import type { AccessLevel } from '@liveworkspace/api-schema/access-levels';
import type { IndexClient, Item, SharedWithItem, ShareLink } from '@liveworkspace/index-client';
import { readOptionalBody, type ItemRouteContext } from './access';

type ListAsked = Exclude<ReturnType<typeof listAskedOf>, { error: unknown }>;
type Deleted = Awaited<ReturnType<IndexClient['deleteItem']>>;

export type IndexRouteBindings<C extends ItemRouteContext<unknown>> = {
  /** What an answer names a list of items and one of them (`designs`, `design`). */
  collection: string;
  noun: string;
  json: (body: unknown, init?: ResponseInit) => Response;
  noContent: (headers?: Record<string, string>) => Response;
  requireOwner: (ctx: C) => string | Response;
  index: {
    clientFor: (ctx: C) => IndexClient | Response;
    listAsked: (client: IndexClient, asked: ListAsked) => Promise<Item[]>;
    sharedAsked: (client: IndexClient, asked: ListAsked) => Promise<SharedWithItem[]>;
    summaryOf: (item: Item) => object;
    shareLinkOf: (link: ShareLink) => unknown;
    refusal: (err: unknown) => Response;
  };
  /** The names of these people, by id, for the owners of what is shared with the caller; one unknown is left out. */
  ownerNames: (
    env: C['env'],
    ids: readonly string[],
  ) => Promise<ReadonlyMap<string, { name: string }>>;
  /** Filing an item, by these doors (to Archived and back, to another folder or space): who is in a space, for what a
   *  move would do. Null for a product that files through the index alone. */
  filing: {
    teamPeople: (
      env: C['env'],
      teamId: string,
    ) => ReturnType<Parameters<typeof throughMoveDoor>[0]['peopleOf']>;
  } | null;
  /** Whether a delete says the item was taken offline (Offline Mode): its cloud copy goes for good, not to the Trash. */
  goesOffline: (request: Request) => boolean;
  /** Runs that purge, with whatever the item's room must know first, answering what the 204 says of it. */
  purgeOffline: (ctx: C, itemId: string, purge: () => Promise<Deleted>) => Promise<Deleted>;
  /** The title of the item's Community post, when `code` is its open link. */
  postTitle: (env: C['env'], itemId: string, code: string) => Promise<string | null>;
  countCopy: (env: C['env'], itemId: string, copierId: string, network: string) => Promise<unknown>;
  /** Whether the name a copy is asked for is cut to the name cap here, or sent to the index as it came. */
  capsCopyName: boolean;
  /** Whether a copy through a post's link that brings its own name is counted toward the post too. */
  countsNamedCopies: boolean;
  /** Whether this app offers a new link at this level (docs/specs/013-workspace/share-roles.md "What a new share
   *  offers"). One it does not is refused by name, never handed another level. */
  offersLevel: (level: AccessLevel) => boolean;
  /** Whether a share here also sets who must sign in to open the item's links (Require Sign In and its email domains).
   *  That rule is the whole item's, so an app that says no leaves it alone and ignores both fields. */
  setsSignIn: boolean;
};

export function createIndexRoutes<C extends ItemRouteContext<unknown>>(b: IndexRouteBindings<C>) {
  const { json, noContent, index, filing } = b;

  /** GET /api/<items>. */
  async function handleList(ctx: C): Promise<Response> {
    const owner = b.requireOwner(ctx);
    if (owner instanceof Response) return owner;
    // `?team=all&q=...&limit=...`: mine and every joined team, searched and capped at the index, in one page (the
    // MCP's find); without them, the personal library, every page. `&archived=1`: the caller's Archived instead;
    // `?shared=1`: what others shared with them.
    const asked = listAskedOf(ctx.url.searchParams);
    if ('error' in asked) return json(asked, { status: 400 });
    const client = index.clientFor(ctx);
    if (client instanceof Response) return client;
    try {
      if (asked.shared) {
        const shared = await index.sharedAsked(client, asked);
        return json({ [b.collection]: await sharedRows(ctx, shared) });
      }
      const items = await index.listAsked(client, asked);
      return json({ [b.collection]: items.map(index.summaryOf) });
    } catch (err) {
      return index.refusal(err);
    }
  }

  // What is shared with the caller, each with their link's level and its owner's name where the Explorer's Shared With Me
  // shows one (not for a team's item). Where its owner keeps it is not theirs to know: no folder and no space.
  async function sharedRows(ctx: C, shared: readonly SharedWithItem[]) {
    const owners = [
      ...new Set(shared.filter((s) => s.item.teamId === null).map((s) => s.item.ownerId)),
    ];
    const names = owners.length ? await b.ownerNames(ctx.env, owners) : null;
    return shared.map(({ item, level }) => {
      const ownerName = item.teamId === null ? names?.get(item.ownerId)?.name : undefined;
      return {
        ...index.summaryOf(item),
        folderId: null,
        teamId: null,
        role: level,
        ...(ownerName ? { ownerName } : {}),
      };
    });
  }

  /** Null for anything but the doors above. */
  async function handleIndexRoutes(ctx: C): Promise<Response | null> {
    const { request, segments } = ctx;
    const id = segments[2];
    if (!id) return null;
    const isDelete = segments.length === 3 && request.method === 'DELETE';
    const isCopy = segments.length === 4 && segments[3] === 'copy' && request.method === 'POST';
    const isShare = segments.length === 4 && segments[3] === 'share' && request.method === 'POST';
    // To the owner's Archived and back out (@liveworkspace/index-app archive-doors.ts).
    const archiveDoor = filing ? archiveDoorOf(segments, request.method) : null;
    // To another folder or space, and what that would do (@liveworkspace/index-app move-doors.ts).
    const moveDoor = filing ? moveDoorOf(segments, request.method) : null;
    if (!isDelete && !isCopy && !isShare && !archiveDoor && !moveDoor) return null;
    const client = index.clientFor(ctx);
    if (client instanceof Response) return client;
    if (filing && moveDoor) return move(ctx, client, id, moveDoor, filing);
    try {
      if (isDelete) return await remove(ctx, client, id);
      const body = await readOptionalBody(request);
      if (archiveDoor) {
        const item = await throughArchiveDoor(client, archiveDoor, id, body);
        if ('error' in item) return json(item, { status: 400 });
        return json({ [b.noun]: index.summaryOf(item) });
      }
      return await (isCopy ? copy(ctx, client, id, body) : share(client, id, body));
    } catch (err) {
      return index.refusal(err);
    }
  }

  async function move(
    ctx: C,
    client: IndexClient,
    id: string,
    door: NonNullable<ReturnType<typeof moveDoorOf>>,
    { teamPeople }: NonNullable<typeof filing>,
  ): Promise<Response> {
    const personId = b.requireOwner(ctx);
    if (personId instanceof Response) return personId;
    const done = await throughMoveDoor({
      client,
      door,
      itemId: id,
      team: ctx.url.searchParams.get('team'),
      body: door === 'move' ? await readOptionalBody(ctx.request) : {},
      personId,
      teams: ctx.teams,
      peopleOf: (spaceId) => teamPeople(ctx.env, spaceId),
    });
    if ('error' in done) {
      const { status, ...refused } = done;
      return json(refused, { status });
    }
    return json('move' in done ? done : { [b.noun]: index.summaryOf(done.item) });
  }

  async function remove(ctx: C, client: IndexClient, id: string): Promise<Response> {
    if (b.goesOffline(ctx.request)) {
      const purge = () => client.deleteItem(id, { permanent: true, reason: 'offline' });
      return noContent(purgeAtHeaders(await b.purgeOffline(ctx, id, purge)));
    }
    const permanent = ['1', 'true'].includes(ctx.url.searchParams.get('permanent') ?? '');
    // To the Trash, an API client hears 410 for one already there (its purge clock is not restarted).
    // A move into the Trash says its purge date beside the 204 (X-Trash-Purge-At, by the space's tier).
    const moved = await client.deleteItem(id, { permanent, fromLive: !permanent });
    return noContent(purgeAtHeaders(moved));
  }

  async function copy(
    ctx: C,
    client: IndexClient,
    id: string,
    body: Record<string, unknown>,
  ): Promise<Response> {
    // A copy through a Community post's link is named after the post (docs/specs/025-community/community.md): the
    // author's own item name was never published.
    const via = shareAccessOf(ctx.request);
    const asked = typeof body.name === 'string' ? body.name : '';
    const named = b.capsCopyName && asked ? capStoredName(asked, null, b.noun) : asked;
    const post =
      via && (!named || b.countsNamedCopies) ? await b.postTitle(ctx.env, id, via.code) : null;
    const title = named || (post ? capStoredName(post, null, b.noun) : '');
    // A copy through the post's open link counts toward it: once per copier, and at most a few from one network, so it
    // is counted here, where the copier's network is known, before the index copies (whose own count,
    // routes/internal-items.ts, then adds nothing).
    const copier = ctx.verifiedUserId ?? ctx.resolveOwner();
    if (post !== null && copier) await b.countCopy(ctx.env, id, copier, clientRateKey(ctx.request));
    const { item } = await client.copyItem(id, title ? { title } : {}, via);
    return json({ [b.noun]: { ...index.summaryOf(item), tabs: [] } }, { status: 201 });
  }

  async function share(
    client: IndexClient,
    id: string,
    body: Record<string, unknown>,
  ): Promise<Response> {
    // The link's role, expiry and tab, refused when unreadable, never dropped to the default (shareLinkAskedOf).
    const ask = shareLinkAskedOf(body);
    if ('error' in ask) return json(ask, { status: 400 });
    const { level } = ask.link;
    // The index's own code for it, so a client reads one refusal whichever side gave it.
    if (level && !b.offersLevel(level))
      return json({ error: 'level_not_offered' }, { status: 400 });
    // Require Sign In and email domains (one-explorer-contracts.md "Sharing and access"): the item's one rule, set
    // before the link so it opens behind it; left as it is when the body names neither.
    const asked = shareSignInAskedOf(b.setsSignIn ? body : {});
    if ('error' in asked) return json(asked, { status: 400 });
    const signIn = await applyShareSignIn(client, id, asked.rule);
    const { link } = await client.createShareLink(id, ask.link);
    return json({ link: index.shareLinkOf(link), ...(signIn ? { signIn } : {}) }, { status: 201 });
  }

  return { handleList, handleIndexRoutes };
}
