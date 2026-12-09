// Draw with AI's two calls (docs/specs/024-agents/ai-drawing.md; blueprint ai-drawing.md "The editor"): plan, which
// answers a draft (or the AI's words when there was nothing to change), and apply, which writes a draft as the person's
// AI's changeset. A refusal the api names throws an AiRefusal with its fixed words (and, for a key, whose key failed);
// anything else is a failure the tool says in its own words.
import { aiRefusalOf } from '@liveworkspace/ask/ai-turns';
import {
  AI_DRAW_ERRORS,
  CLIENT_HEADER,
  type AiDrawApplyRequest,
  type AiDrawRequest,
  type AiDrawResponse,
  type ChangesetResponse,
} from '@livediagram/api-schema';
import { API_BASE, apiFetch, apiHeaders, expectOk } from '@/lib/api/core';

const urlOf = (documentId: string, tabId: string, apply: boolean) =>
  `${API_BASE}/documents/${documentId}/tabs/${encodeURIComponent(tabId)}/ai-draw${apply ? '/apply' : ''}`;

async function post<T>(
  url: string,
  ownerId: string,
  shareCode: string | null,
  body: unknown,
  action: string,
  signal?: AbortSignal,
): Promise<T> {
  const res = await apiFetch(url, {
    method: 'POST',
    // Counted as the editor's front door, as the toast's revert is.
    headers: await apiHeaders(ownerId, {
      share: shareCode,
      body: true,
      extra: { [CLIENT_HEADER]: 'editor' },
    }),
    body: JSON.stringify(body),
    ...(signal ? { signal } : {}),
  });
  if (!res.ok) {
    const refusal = await aiRefusalOf(res, AI_DRAW_ERRORS);
    if (refusal) throw refusal;
  }
  return expectOk<T>(res, action);
}

/** Plans a turn on `tabId`; `signal` stops it. */
export function planAiDraw(
  ownerId: string,
  documentId: string,
  tabId: string,
  shareCode: string | null,
  body: AiDrawRequest,
  signal: AbortSignal,
): Promise<AiDrawResponse> {
  return post(urlOf(documentId, tabId, false), ownerId, shareCode, body, 'draw with AI', signal);
}

/** Writes a draft as one changeset. */
export function applyAiDraw(
  ownerId: string,
  documentId: string,
  tabId: string,
  shareCode: string | null,
  body: AiDrawApplyRequest,
): Promise<ChangesetResponse> {
  return post(urlOf(documentId, tabId, true), ownerId, shareCode, body, 'apply AI drawing');
}
