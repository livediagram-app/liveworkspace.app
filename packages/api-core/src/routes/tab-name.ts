// PUT /api/<items>/<id>/tabs/<tabId>/name: a tab rename on its own (each product's docs/specs/024-agents/
// agent-changesets.md "Whole-tab saves and tab renames"), for the CLI, the MCP and any script, which never do
// whole-tab saves. Advances the tab's revision and is relayed to the room as the same tab-meta an editor's own rename
// sends (CS42). Each api's `routes/tab-name-route.ts` binds this once.

import { capStoredName } from '@liveworkspace/api-kit/stored-name';
import type { ItemAccess, ItemRouteContext } from './access';

type NamedItem = {
  ownerId: string;
  teamId: string | null;
  tabs: readonly { id: string; name: string }[];
};

export type TabNameBindings<C extends ItemRouteContext<unknown>> = {
  logId: string;
  json: (body: unknown, init?: ResponseInit) => Response;
  notFound: () => Response;
  requireOwner: (ctx: C) => string | Response;
  missingItem: (ctx: C, itemId: string) => Promise<Response>;
  grantOn: (ctx: C, itemId: string) => ItemAccess | null;
  /** Who may name a tab: an Editor, or whoever else the product lets write a page. */
  gateWrite: (
    ctx: C,
    itemId: string,
    ownerId?: string,
    teamId?: string | null,
    tabId?: string,
  ) => Promise<boolean>;
  /** What a rename the gate refused answers: 403, or 404 to a grant confined to another tab. */
  deniedWrite: (ctx: C, itemId: string, tabId: string) => Response;
  /** What a grant confined to this very tab is told: it edits the tab's content, never its name
   *  (docs/specs/013-workspace/tab-scoped-share-links.md). */
  structureRefusal: (itemId: string, tabId: string) => Response;
  getItem: (env: C['env'], itemId: string) => Promise<NamedItem | null>;
  /** Stores the name and answers the tab's new revision, or null for a tab that went meanwhile. */
  renameTab: (env: C['env'], tabId: string, name: string) => Promise<number | null>;
  /** Awaited, bounded by ROOM_RELAY_TIMEOUT_MS; a room that misses it is logged and never fails the rename. */
  relayRename: (env: C['env'], itemId: string, tabId: string, name: string) => Promise<unknown>;
};

export function createTabRename<C extends ItemRouteContext<unknown>>(b: TabNameBindings<C>) {
  const { json, notFound } = b;
  return async function handleTabRename(ctx: C, id: string, tabId: string): Promise<Response> {
    const owner = b.requireOwner(ctx);
    if (owner instanceof Response) return owner;
    const existing = await b.getItem(ctx.env, id);
    if (!existing) return b.missingItem(ctx, id);
    if (!(await b.gateWrite(ctx, id, existing.ownerId, existing.teamId, tabId))) {
      return b.deniedWrite(ctx, id, tabId);
    }
    if ((b.grantOn(ctx, id)?.tabScope ?? null) !== null) return b.structureRefusal(id, tabId);
    const summary = existing.tabs.find((t) => t.id === tabId);
    if (!summary) return notFound();
    const body = (await ctx.request.json().catch(() => null)) as { name?: unknown } | null;
    if (typeof body?.name !== 'string' || body.name.trim() === '') {
      return json(
        { error: 'invalid_name', message: 'name must be a non-empty string' },
        { status: 400 },
      );
    }
    const name = capStoredName(body.name, summary.name, 'tab');
    const rev = await b.renameTab(ctx.env, tabId, name);
    if (rev === null) return notFound();
    console.info('[changeset] tab-renamed', { [b.logId]: id, tabId, rev });
    await b.relayRename(ctx.env, id, tabId, name);
    return json({ tab: { ...summary, name } });
  };
}
