// Catch Up's reads (docs/specs/026-plan/catch-up.md; blueprint catch-up.md C4): the entries since a time, and the AI
// summary of a range. An Offline plan keeps no history, so it is never asked. A session on a tab-scoped link names its
// tab. A summary refusal the api names throws a DraftRefusal carrying its fixed words.

import {
  CATCH_UP_ERRORS,
  type CatchUpError,
  type CatchUpResponse,
  type CatchUpSummaryRequest,
  type CatchUpSummaryResponse,
} from '@liveplanner/api-schema';
import { DraftRefusal, refusalOf } from '@/components/describe/draft-client';
import { isOfflineId } from '../offline/offline-store';
import { API_BASE, apiFetch, apiHeaders, expectOk } from './core';
import type { ItemsScope } from './items';

const enc = encodeURIComponent;
const tabQuery = (scope: ItemsScope, first: '?' | '&') =>
  scope.tabId ? `${first}tabId=${enc(scope.tabId)}` : '';

export async function fetchCatchUp(
  scope: ItemsScope,
  since: number,
): Promise<CatchUpResponse | 'offline'> {
  if (await isOfflineId(scope.projectId)) return 'offline';
  const res = await apiFetch(
    `${API_BASE}/projects/${enc(scope.projectId)}/catch-up?since=${Math.floor(since)}${tabQuery(scope, '&')}`,
    { headers: await apiHeaders(scope.ownerId, { share: scope.shareCode }) },
  );
  return expectOk<CatchUpResponse>(res, 'catch up');
}

const make = (status: number, code: CatchUpError, message: string) =>
  new DraftRefusal(status, code, message);

export async function postCatchUpSummary(
  scope: ItemsScope,
  body: CatchUpSummaryRequest,
  signal?: AbortSignal,
): Promise<CatchUpSummaryResponse> {
  const res = await apiFetch(
    `${API_BASE}/projects/${enc(scope.projectId)}/catch-up/summary${tabQuery(scope, '?')}`,
    {
      method: 'POST',
      headers: await apiHeaders(scope.ownerId, { share: scope.shareCode, body: true }),
      body: JSON.stringify(body),
      ...(signal ? { signal } : {}),
    },
  );
  if (!res.ok) {
    const refusal = await refusalOf(res, CATCH_UP_ERRORS, make);
    if (refusal) throw refusal;
  }
  return expectOk<CatchUpSummaryResponse>(res, 'catch up summary');
}
