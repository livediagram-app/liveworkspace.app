// The card as the Inbox draws it (docs/specs/026-plan/items.md "In the Inbox", blueprint item-store.md "Inbox"):
// GET /items/:itemId/preview for anyone who may read the card, answering what its Detailed face shows as text
// (cardPreviewOf), so the Inbox shows the card a thread is on rather than its board's picture. A card not in the
// store, in the Trash or archived is not found: the Inbox then shows the item's thumbnail.

import type { ItemPreviewResponse } from '@liveplanner/api-schema';
import { isArchived, isTrashed, typesOf } from '@liveplanner/items';
import { cardPreviewOf } from '@liveplanner/project';
import { readItem } from '../db';
import { json, methodNotAllowed } from '../responses';
import type { PlanRouteContext } from './context';
import { itemCaller, itemNotFound } from './item-route-kit';

export async function itemPreview(
  ctx: PlanRouteContext,
  projectId: string,
  itemId: string,
): Promise<Response> {
  if (ctx.request.method !== 'GET') return methodNotAllowed();
  const caller = await itemCaller(ctx, projectId, 'read');
  if (caller instanceof Response) return caller;
  if (caller.scope && !caller.scope.has(itemId)) return itemNotFound();
  const item = await readItem(ctx.env, projectId, itemId);
  if (!item || isTrashed(item) || isArchived(item)) {
    console.info('[items] preview.missing', { projectId, found: item !== null });
    return itemNotFound();
  }
  const preview = cardPreviewOf(item, typesOf(caller.doc?.itemTypes));
  console.info('[items] preview.read', {
    projectId,
    fields: preview.fields.length,
    labels: preview.labels.length,
  });
  const answer: ItemPreviewResponse = { preview };
  return json(answer);
}
