// Describing with AI from the editor (docs/specs/030-site/site-ai.md): the person's words to `POST /api/site-ai`,
// the model's reply back. A refusal rejects with an Error whose message is the api's own fixed words, fit to show.
import type { SiteAiPurpose, SiteAiResponse } from '@livesites/api-schema';
import { API_BASE, apiFetch, apiHeaders } from './core';

const FAILED = 'AI could not be reached. Check your connection and try again.';

export async function apiSiteAi(
  ownerId: string,
  body: { designId: string; purpose: SiteAiPurpose; words: string },
  signal: AbortSignal,
): Promise<string> {
  let res: Response;
  try {
    res = await apiFetch(`${API_BASE}/site-ai`, {
      method: 'POST',
      headers: await apiHeaders(ownerId, { body: true }),
      body: JSON.stringify(body),
      signal,
    });
  } catch (e) {
    if (signal.aborted) throw e;
    throw new Error(FAILED, { cause: e });
  }
  const data = (await res.json().catch(() => null)) as
    (Partial<SiteAiResponse> & { message?: unknown }) | null;
  if (!res.ok || typeof data?.reply !== 'string')
    throw new Error(typeof data?.message === 'string' && data.message ? data.message : FAILED);
  return data.reply;
}
