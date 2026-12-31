// /api/<items>/<id>/tabs/<tabId>/link: POST {from} shares a tab of another of the caller's items (`from`) into this one
// (each product's docs/specs/006-document "tab many-to-many"). Both items then hold the tab, each its own copy under the
// same tab id in its own Durable Object, and a write to it in either reaches the other (its room's tab-shares.ts).
// Answers the tab as this item now holds it, so the editor can show it without reading the whole item.
//
// Runs in this item's room. The rules and steps are @liveworkspace/index-app's (tab-link.ts `linkSharedTab`): the
// caller must edit this item AND `from` as their own (an edit grant the index gives them on each, not a share link's,
// not one tab's, not a workbench's), and `from` must hold the tab. The second half stops anyone grafting in a tab they
// cannot edit.

import {
  linkSharedTab,
  type ItemGrant,
  type TabLinkAccess,
  type TabLinkInput,
} from '@liveworkspace/index-app';

/** The access a product's `grantOn` reads off a grant for an item. */
type HeldAccess = { role: string; tabScope: string | null; shareCode: string | null };

/** What this route reads of a request in the item's room. */
export type TabLinkContext = {
  request: Request;
  env: object;
  segments: string[];
  grant?: ItemGrant | null;
};

export type TabLinkRouteBindings<C extends TabLinkContext, T> = {
  grantOn: (ctx: C, id: string) => HeldAccess | null;
  /** The index's grant on another item for this caller, or its refusal. */
  resolveGrant: (ctx: C, id: string) => Promise<ItemGrant | null | Response>;
  requireOwner: (ctx: C) => string | Response;
  readBody: (ctx: C) => Promise<Record<string, unknown> | Response>;
  /** Whether the item is there (its stored meta). */
  itemMeta: (env: C['env'], id: string) => Promise<unknown>;
  missingItem: (ctx: C, id: string) => Promise<Response>;
  /** Whether a workbench session asks, which reaches its one item only. A product with none answers false. */
  fromWorkbench: (ctx: C) => boolean;
  getTab: (env: C['env'], id: string, tabId: string) => Promise<T | null>;
  sourceRoom: (env: C['env'], from: string) => ReturnType<TabLinkInput<T>['sourceRoom']>;
  take: (
    env: C['env'],
    id: string,
    tabId: string,
    copy: Parameters<TabLinkInput<T>['take']>[0],
  ) => Promise<boolean>;
  json: (body: unknown, init?: ResponseInit) => Response;
  badRequest: (message: string) => Response;
  forbidden: () => Response;
  notFound: () => Response;
};

/** The route for a product's own route context (`C`) and tab (`T`). */
export function createTabLinkRoute<C extends TabLinkContext, T>(b: TabLinkRouteBindings<C, T>) {
  function accessOf(ctx: C, id: string): TabLinkAccess | null {
    const grant = b.grantOn(ctx, id);
    // The item's team and owner as the index's grant names them: a link stays in one scope (tab-link.ts).
    const claims = ctx.grant;
    return grant && claims
      ? {
          level: grant.role,
          tab: grant.tabScope,
          shareCode: grant.shareCode,
          team: claims.team,
          owner: claims.owner ?? null,
        }
      : null;
  }

  return async function handleTabLink(ctx: C): Promise<Response | null> {
    const { request, env, segments } = ctx;
    if (
      segments.length !== 6 ||
      segments[3] !== 'tabs' ||
      segments[5] !== 'link' ||
      request.method !== 'POST'
    ) {
      return null;
    }
    const id = segments[2]!;
    const tabId = segments[4]!;
    const owner = b.requireOwner(ctx);
    if (owner instanceof Response) return owner;
    if (!(await b.itemMeta(env, id))) return b.missingItem(ctx, id);
    const body = await b.readBody(ctx);
    if (body instanceof Response) return body;
    const out = await linkSharedTab<T>({
      targetId: id,
      tabId,
      from: body.from,
      workbench: b.fromWorkbench(ctx),
      target: accessOf(ctx, id),
      // The request carries the grant on this item alone: the caller's on `from` is the index's to give.
      source: async (from) => {
        if (!(await b.itemMeta(env, from))) return 'missing';
        const grant = await b.resolveGrant(ctx, from);
        if (grant instanceof Response) return grant;
        return accessOf({ ...ctx, grant }, from);
      },
      held: () => b.getTab(env, id, tabId),
      sourceRoom: (from) => b.sourceRoom(env, from),
      take: (copy) => b.take(env, id, tabId, copy),
    });
    if (out.ok) return b.json({ tab: out.tab });
    if ('response' in out) return out.response;
    if (out.status === 400) return b.badRequest(out.error);
    if (out.status === 403 && out.error === 'forbidden') return b.forbidden();
    if (out.status === 404) return b.notFound();
    return b.json({ error: out.error }, { status: out.status });
  };
}
