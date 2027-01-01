// The Trash (own and every joined team's), for API clients (index-adapters.ts): GET /api/trash,
// POST /api/trash/:id/restore, DELETE /api/trash/:id and, where a product has it, DELETE /api/trash. Each api's
// `routes/trash.ts` binds this once.

import { ownSpaceIdOf } from '@liveworkspace/api-schema/own-space';
import { trashPurgeDueAt } from '@liveworkspace/api-schema/trash';
import {
  LIST_LIMIT_MAX,
  emptyWholeTrash,
  type App,
  type IndexClient,
} from '@liveworkspace/index-client';
import { allPages } from '@liveworkspace/index-app';
import type { ItemRouteContext } from './access';

export type TrashRouteBindings<C> = {
  app: App;
  /** The name a restored item is answered under (`design`). */
  noun: string;
  /** Whether `DELETE /api/trash` empties the whole Trash, the caller's or (`?team=`) a team's they have joined. */
  empties: boolean;
  requireOwner: (ctx: C) => string | Response;
  clientFor: (ctx: C) => IndexClient | Response;
  refusal: (err: unknown) => Response;
  json: (body: unknown, init?: ResponseInit) => Response;
  noContent: () => Response;
  notFound: () => Response;
};

export function createTrashRoutes<C extends ItemRouteContext<unknown>>(b: TrashRouteBindings<C>) {
  const { json, notFound } = b;

  return async function handleTrash(ctx: C): Promise<Response> {
    const { request, segments, url } = ctx;
    const id = segments[2];
    const isList = segments.length === 2 && request.method === 'GET';
    const isEmpty = b.empties && segments.length === 2 && request.method === 'DELETE';
    const isRestore =
      !!id && segments.length === 4 && segments[3] === 'restore' && request.method === 'POST';
    const isPurge = !!id && segments.length === 3 && request.method === 'DELETE';
    if (!isList && !isEmpty && !isRestore && !isPurge) return notFound();
    const owner = b.requireOwner(ctx);
    if (owner instanceof Response) return owner;
    const client = b.clientFor(ctx);
    if (client instanceof Response) return client;
    const names = new Map((ctx.teams ?? []).map((t) => [t.id, t.name]));
    // The Trash to empty: the caller's own, by either name, or a team's they have joined.
    const asked = isEmpty ? url.searchParams.get('team') : null;
    const team = asked === 'personal' || asked === ownSpaceIdOf(owner, ctx.teams) ? null : asked;
    if (team !== null && !names.has(team)) return notFound();
    try {
      if (isEmpty) {
        const { purged } = await emptyWholeTrash(client.emptyTrash, {
          app: b.app,
          ...(team ? { team } : {}),
        });
        console.info('[trash] emptied', team !== null ? 'team' : 'personal', purged);
        return json({ purged });
      }
      if (isList) {
        const items = await allPages((cursor) =>
          client
            .listTrash({ app: b.app, limit: LIST_LIMIT_MAX, ...(cursor ? { cursor } : {}) })
            .then((p) => ({ list: p.items, nextCursor: p.nextCursor })),
        );
        const trash = items.map((item) => {
          const trashedAt = item.trashedAt ?? item.updatedAt;
          return {
            id: item.id,
            name: item.title,
            teamId: item.teamId,
            teamName: item.teamId ? (names.get(item.teamId) ?? null) : null,
            trashedAt,
            // The index's date, by the space's owner's tier (Work Tracker 1582); 30 days for one it gave none.
            purgeAt: trashPurgeDueAt(trashedAt, item.purgeAt),
            reason: item.trashReason ?? 'deleted',
          };
        });
        return json({ trash });
      }
      if (isRestore) {
        // Only what is in the Trash: a live one is 409 `not_trashed`, so no caller hears "restored" for nothing.
        const { item } = await client.restoreItem(id, { fromTrash: true });
        return json({ [b.noun]: { id: item.id, name: item.title } });
      }
      // Only what is in the Trash: a live one is 409 `not_trashed`, never purged through this door.
      await client.deleteItem(id!, { permanent: true, fromTrash: true });
      return b.noContent();
    } catch (err) {
      return b.refusal(err);
    }
  };
}
