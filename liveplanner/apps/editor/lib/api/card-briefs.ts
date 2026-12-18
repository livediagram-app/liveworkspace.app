// Card fields across plans, as the editor reads them (docs/specs/026-plan/item-types.md "Card fields across plans",
// blueprint item-types.md "Cross-plan Card fields"): another plan's card briefs and a card's back-links. A read of
// another plan goes to that plan's own door with the reader's own access (apiFetch adds the reader's grant on it,
// never this plan's share link), so a link never shows more than the reader could open. A refusal (no access, the
// plan in the Trash or gone) answers `unreadable`, the same whatever the reason.

import type {
  BackLink,
  BackLinksResponse,
  CardBriefsResponse,
  PlanResponse,
} from '@liveplanner/api-schema';
import type { ItemTypeDef } from '@liveplanner/items';
import { API_BASE, apiFetch, apiHeaders } from './core';
import type { ItemsScope } from './items';
import { isOfflineId } from '../offline/offline-store';
import { workbenchAllows } from './workbench-confinement';

export type BriefsAnswer =
  | { kind: 'ok'; briefs: CardBriefsResponse }
  | { kind: 'unreadable' }
  // The plan could not be reached (offline, a 5xx): try again later, keeping what was read.
  | { kind: 'failed' };

const enc = encodeURIComponent;
const briefsUrl = (plan: string, query: string) =>
  `${API_BASE}/projects/${enc(plan)}/card-briefs?${query}`;

async function readBriefs(ownerId: string, url: string): Promise<BriefsAnswer> {
  if (!workbenchAllows(url)) return { kind: 'unreadable' };
  try {
    const res = await apiFetch(url, { headers: await apiHeaders(ownerId) });
    if (res.ok) return { kind: 'ok', briefs: (await res.json()) as CardBriefsResponse };
    return res.status === 401 || res.status === 403 || res.status === 404
      ? { kind: 'unreadable' }
      : { kind: 'failed' };
  } catch {
    return { kind: 'failed' };
  }
}

/** The briefs of up to CARD_BRIEFS_IDS_MAX cards of `plan`, by id. */
export const fetchCardBriefs = (ownerId: string, plan: string, ids: readonly string[]) =>
  readBriefs(ownerId, briefsUrl(plan, `ids=${ids.map(enc).join(',')}`));

/** `plan`'s live cards matching `q` (number, ref or title; blank: the newest), of `types`. */
export const searchCardBriefs = (
  ownerId: string,
  plan: string,
  q: string,
  types: readonly string[],
  signal?: AbortSignal,
) =>
  readBriefs(
    ownerId,
    briefsUrl(plan, `q=${enc(q)}${types.length ? `&types=${types.map(enc).join(',')}` : ''}`),
  ).then((a) => (signal?.aborted ? ({ kind: 'failed' } as const) : a));

/** The cards of other plans linking to `itemId`, as its plan records them; [] when none or unreadable. */
export async function fetchBackLinks(scope: ItemsScope, itemId: string): Promise<BackLink[]> {
  const url = `${API_BASE}/projects/${enc(scope.projectId)}/items/${enc(itemId)}/back-links`;
  // An offline plan is linked from nowhere (it can't be read from another plan).
  if (!workbenchAllows(url) || (await isOfflineId(scope.projectId))) return [];
  try {
    const res = await apiFetch(url, {
      headers: await apiHeaders(scope.ownerId, { share: scope.shareCode }),
    });
    return res.ok ? ((await res.json()) as BackLinksResponse).links : [];
  } catch {
    return [];
  }
}

/** Another plan's card types (the type editor's Links To for a field in another plan); null when unreadable. */
export async function fetchPlanTypes(
  ownerId: string,
  plan: string,
): Promise<readonly ItemTypeDef[] | null> {
  const url = `${API_BASE}/projects/${enc(plan)}/plan`;
  if (!workbenchAllows(url)) return null;
  try {
    const res = await apiFetch(url, { headers: await apiHeaders(ownerId) });
    return res.ok ? ((await res.json()) as PlanResponse).types : null;
  } catch {
    return null;
  }
}
