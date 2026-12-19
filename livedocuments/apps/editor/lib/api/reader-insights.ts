// Reader Insights from the editor (docs/specs/012-collaboration/reader-insights.md; blueprint RI5 to RI8): a reader's
// status read and its open's writes, and the panel's read and switch. A reader's calls never throw: recording must
// never interrupt reading.
import {
  CLIENT_HEADER,
  type ReaderInsightsResponse,
  type ReaderRange,
  type ReaderRangeRefusal,
  type ReaderViewStatus,
  type ReaderViewWrite,
} from '@livedocuments/api-schema';
import { debugLog } from '@liveworkspace/workbench/lib/debug-log';
import { API_BASE, apiFetch, apiHeaders, expectOk } from './core';
import { NO_GRANT_WAIT, bodyBytes, takeKeepalive, unloadHeaders } from './unload-requests';

export type ReaderWho = { ownerId: string; shareCode: string | null };

const viewsUrl = (documentId: string) => `${API_BASE}/documents/${documentId}/reader-views`;
const insightsUrl = (documentId: string) => `${API_BASE}/documents/${documentId}/reader-insights`;

const headers = (who: ReaderWho, json = false) =>
  apiHeaders(who.ownerId, {
    share: who.shareCode,
    body: json,
    extra: { [CLIENT_HEADER]: 'editor' },
  });

/** Whether this reader's views are being kept now; false whenever it cannot be known. */
export async function apiReaderStatus(who: ReaderWho, documentId: string): Promise<boolean> {
  try {
    const res = await apiFetch(viewsUrl(documentId), { headers: await headers(who) });
    if (!res.ok) return false;
    const body = (await res.json()) as Partial<ReaderViewStatus>;
    return body.recording === true;
  } catch {
    return false;
  }
}

/** One open's numbers so far. `leaving`: the page is going, so it goes at once with the headers it holds, kept alive
 *  while it fits the page's budget. Failures are dropped. */
export async function apiRecordReaderView(
  who: ReaderWho,
  documentId: string,
  write: ReaderViewWrite,
  leaving = false,
): Promise<void> {
  const body = JSON.stringify(write);
  try {
    if (leaving) {
      const held = unloadHeaders(who.ownerId, documentId, who.shareCode);
      if (!held) return;
      void apiFetch(
        viewsUrl(documentId),
        {
          method: 'POST',
          headers: { ...held, 'Content-Type': 'application/json' },
          body,
          keepalive: takeKeepalive(bodyBytes(body)),
        },
        NO_GRANT_WAIT,
      ).catch(() => {});
      return;
    }
    await apiFetch(viewsUrl(documentId), {
      method: 'POST',
      headers: await headers(who, true),
      body,
    });
  } catch {
    debugLog('[reader-insights] write dropped', { reason: 'network' });
  }
}

/** The panel's numbers over `range`, or over the plan's first range when it is null (the answer says which). A range
 *  the owner's plan no longer has (a downgrade while the panel was open) is read again as the plan's first. */
export async function apiReaderInsights(
  who: ReaderWho,
  documentId: string,
  range: ReaderRange | null,
  tabId: string | null,
): Promise<ReaderInsightsResponse> {
  const query = new URLSearchParams();
  if (range) query.set('range', range);
  if (tabId) query.set('tab', tabId);
  const res = await apiFetch(`${insightsUrl(documentId)}?${query}`, {
    headers: await headers(who),
  });
  if (range && res.status === 403) {
    const body: unknown = await res
      .clone()
      .json()
      .catch(() => null);
    if (isRangeRefusal(body)) return apiReaderInsights(who, documentId, null, tabId);
  }
  return expectOk<ReaderInsightsResponse>(res, 'read reader insights');
}

const isRangeRefusal = (body: unknown): body is ReaderRangeRefusal =>
  typeof body === 'object' && body !== null && 'error' in body && body.error === 'range_needs_pro';

export async function apiSetReaderInsights(
  who: ReaderWho,
  documentId: string,
  on: boolean,
): Promise<boolean> {
  const res = await apiFetch(insightsUrl(documentId), {
    method: 'PUT',
    headers: await headers(who, true),
    body: JSON.stringify({ on }),
  });
  return (await expectOk<{ on: boolean }>(res, 'switch reader insights')).on;
}
