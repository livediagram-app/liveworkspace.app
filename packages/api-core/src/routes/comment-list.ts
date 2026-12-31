// `GET /api/<items>/:id/comments?status=` (each product's docs/specs/024-agents/agent-presence.md "Comments", blueprint
// "REST"): the threads across an item, one tab read at a time (PR21). A product binds its item, its gates and what a
// thread says of where it sits. The comment routes' one log line per refusal is here too.

import { peopleForReader } from '@liveworkspace/api-kit/hidden-people';
import { logRefusal } from '@liveworkspace/api-kit/refusal-log';
import {
  isCommentListStatus,
  type CommentListStatus,
} from '@liveworkspace/api-schema/comment-threads';

/** What the comment routes read of a request in the item's room. */
export type CommentContext<Env> = {
  env: Env;
  request: Request;
  url: URL;
  segments: string[];
  token?: { id: string; name?: string | null } | null;
  accountEmail: string | null;
  resolveOwner: () => string | null;
  waitUntil?: ((promise: Promise<unknown>) => void) | undefined;
};

export type CommentedItem = { id: string; ownerId: string; teamId: string | null };

export type CommentListBindings<
  Env,
  C extends CommentContext<Env>,
  Item extends CommentedItem,
  T,
> = {
  /** The item's id as the logs name it (`documentId`). */
  idKey: string;
  json: (body: unknown, init?: ResponseInit) => Response;
  getItem: (env: Env, id: string) => Promise<Item | null>;
  missingItem: (ctx: C, id: string) => Promise<Response>;
  gateRead: (ctx: C, item: Item, tabId?: string) => Promise<boolean>;
  /** The refusal for a caller who reads none of the item. */
  deniedOnTab: (ctx: C, item: Item) => Promise<Response>;
  grantOn: (ctx: C, id: string) => { role: string; tabScope: string | null } | null;
  tabIdsWithComments: (env: Env, id: string) => Promise<string[]>;
  getTab: (env: Env, id: string, tabId: string) => Promise<T | null>;
  /** One tab's threads, as `viewer` may read them. */
  threadsOf: (
    env: Env,
    itemId: string,
    tab: T,
    status: CommentListStatus,
    viewer: string | null,
  ) => Promise<unknown[]> | unknown[];
  /** Whether a grant confined to a tab with no comments is answered an empty list; false where it is refused, as a
   *  caller with no grant is. */
  listsAnEmptyScopedTab: boolean;
};

export function createCommentList<
  Env,
  C extends CommentContext<Env>,
  Item extends CommentedItem,
  T,
>(bind: CommentListBindings<Env, C, Item, T>) {
  const { idKey, json, gateRead, grantOn } = bind;

  /** A grant confined to one tab lists that tab only. */
  return async function listThreads(ctx: C, id: string): Promise<Response> {
    const status = ctx.url.searchParams.get('status') ?? 'open';
    if (!isCommentListStatus(status)) return json({ error: 'invalid_status' }, { status: 400 });
    const item = await bind.getItem(ctx.env, id);
    if (!item) return bind.missingItem(ctx, id);
    const whole = await gateRead(ctx, item);
    const viewer = ctx.resolveOwner();
    const threads: unknown[] = [];
    let readable = whole;
    let tabsRead = 0;
    for (const tabId of await bind.tabIdsWithComments(ctx.env, id)) {
      if (!whole && !(await gateRead(ctx, item, tabId))) continue;
      readable = true;
      // A tab whose body does not parse is left out of the list, not the whole list refused (E21).
      try {
        const tab = await bind.getTab(ctx.env, id, tabId);
        if (tab) threads.push(...(await bind.threadsOf(ctx.env, id, tab, status, viewer)));
        tabsRead++;
      } catch (err) {
        console.warn('[comments] list skipped tab', { [idKey]: id, tabId, error: String(err) });
      }
    }
    if (bind.listsAnEmptyScopedTab && !readable) {
      // A grant confined to a tab with no comments yet still reads that tab: an empty list, as a whole-canvas reader
      // gets, rather than the refusal a caller with no grant at all gets.
      const scope = grantOn(ctx, id)?.tabScope ?? null;
      if (scope !== null && (await gateRead(ctx, item, scope))) readable = true;
    }
    if (!readable) return bind.deniedOnTab(ctx, item);
    console.info('[comments] listed', { [idKey]: id, status, tabsRead, threads: threads.length });
    // A Viewer reads who was mentioned by name, not by id (share-roles.md "Ids a Viewer sees").
    return json({ threads: peopleForReader(threads, grantOn(ctx, id)?.role, viewer) });
  };
}

/** The comment routes with every refusal logged once, with its code. `ownVerb` names a path with a comment's id and no
 *  verb after it. */
export function loggedCommentRoutes<C extends Pick<CommentContext<unknown>, 'segments' | 'token'>>(
  { idKey, ownVerb }: { idKey: string; ownVerb: 'own' | 'delete' },
  route: (ctx: C) => Promise<Response | null> | Response | null,
) {
  // Which comment route a path of this many segments is; a thread verb names itself (its last segment).
  const names: Record<number, string> = { 4: 'list', 6: 'add', 7: ownVerb };
  /** The comment routes, or null for a path that is not theirs. */
  return async function handleCommentRoutes(ctx: C): Promise<Response | null> {
    const res = await route(ctx);
    if (res && res.status >= 400)
      await logRefusal('[comments] refused', res, {
        [idKey]: ctx.segments[2],
        tabId: ctx.segments[4] ?? null,
        route: names[ctx.segments.length] ?? ctx.segments[7] ?? 'comments',
        agent: ctx.token !== null,
      });
    return res;
  };
}
