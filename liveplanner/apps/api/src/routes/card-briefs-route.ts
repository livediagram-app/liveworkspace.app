// The doors a Card field in another plan reads this plan through (docs/specs/026-plan/item-types.md "Card fields
// across plans"; blueprint item-types.md "Cross-plan Card fields"):
//   GET /api/projects/:id/card-briefs?ids=a,b        the briefs of a link's cards, and the ids that are no card here
//   GET /api/projects/:id/card-briefs?q=&types=a,b   a picker's search (live cards, newest change first)
//   GET /api/projects/:id/items/:itemId/back-links   the cards of other plans linking to this card
// Each is read with the caller's own grant on THIS plan, so a link never shows anyone more than they could open: a
// whole-plan read grant, never a tab-scoped one (a project-level door fails closed) nor a Community post's link.
import {
  BACK_LINKS_MAX,
  CARD_BRIEFS_IDS_MAX,
  type BackLinksResponse,
} from '@liveplanner/api-schema';
import { ITEM_TYPE_PATTERN } from '@liveplanner/items';
import { getProject, readItem } from '../db';
import { backLinksOf } from '../plan-room/cross-plan-links';
import { cardBriefsById, searchCardBriefs } from '../plan-room/card-briefs';
import { badRequest, forbidden, json, methodNotAllowed } from '../responses';
import { itemNotFound } from './item-route-kit';
import { gateRead, missingProject, type PlanRouteContext } from './context';

// The most characters a search reads: a ref or a few words of a title.
const SEARCH_MAX = 200;

// A whole-plan read, or the refusal.
async function readable(ctx: PlanRouteContext, projectId: string): Promise<Response | null> {
  const doc = await getProject(ctx.env, projectId);
  if (!doc) return missingProject(ctx, projectId);
  if (await gateRead(ctx, projectId, doc.ownerId, doc.teamId)) return null;
  console.info('[cross-plan] briefs.refused', { projectId });
  return forbidden();
}

const listParam = (raw: string | null): string[] =>
  (raw ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

async function briefs(ctx: PlanRouteContext, projectId: string): Promise<Response> {
  const refused = await readable(ctx, projectId);
  if (refused) return refused;
  const params = ctx.url.searchParams;
  if (params.has('ids')) {
    const ids = listParam(params.get('ids'));
    if (ids.length === 0 || ids.length > CARD_BRIEFS_IDS_MAX)
      return badRequest(`give 1 to ${CARD_BRIEFS_IDS_MAX} card ids`);
    const out = await cardBriefsById(ctx.env, projectId, ids);
    console.info('[cross-plan] briefs.read', {
      cards: out.cards.length,
      missing: out.missing.length,
    });
    return json(out);
  }
  const q = params.get('q');
  if (q === null) return badRequest('give ids, or q to search');
  if (q.length > SEARCH_MAX) return badRequest(`a search reads up to ${SEARCH_MAX} characters`);
  const types = listParam(params.get('types'));
  if (types.length > 32 || types.some((t) => !ITEM_TYPE_PATTERN.test(t)))
    return badRequest('types: card type ids, comma separated');
  const out = await searchCardBriefs(ctx.env, projectId, q, types);
  console.info('[cross-plan] briefs.searched', { cards: out.cards.length });
  return json(out);
}

async function backLinks(
  ctx: PlanRouteContext,
  projectId: string,
  itemId: string,
): Promise<Response> {
  const refused = await readable(ctx, projectId);
  if (refused) return refused;
  // An id that names no card of this plan is not found, as every card door answers it. A card deleted for good keeps
  // its links recorded, for an undo to bring back.
  if (!(await readItem(ctx.env, projectId, itemId))) return itemNotFound();
  const links = await backLinksOf(ctx.env, itemId, BACK_LINKS_MAX);
  const body: BackLinksResponse = { links };
  return json(body);
}

/** /api/projects/:id/card-briefs and /api/projects/:id/items/:itemId/back-links; null for any other path. */
export async function handleCardBriefRoutes(ctx: PlanRouteContext): Promise<Response | null> {
  const { segments, request } = ctx;
  const projectId = segments[2]!;
  if (segments.length === 4 && segments[3] === 'card-briefs')
    return request.method === 'GET' ? briefs(ctx, projectId) : methodNotAllowed();
  if (segments.length === 6 && segments[3] === 'items' && segments[5] === 'back-links')
    return request.method === 'GET' ? backLinks(ctx, projectId, segments[4]!) : methodNotAllowed();
  return null;
}
