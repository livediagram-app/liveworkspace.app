// User preferences (liveworkspace/docs/specs/011-workbench/editor-preferences.md), for the editors whose api answers
// 404 `preferences_not_stored` where a deployment keeps none (livedesign, livepeople, livesites). The others' is
// preferences.ts.
//
// Kept with the person's liveworkspace account, or under a guest's id, so their choices follow them across devices,
// and the ones every app shares across apps. The shape is opaque here: each editor's UserPreferences is the type.
import { API_BASE } from './base';
import type { createApiCore } from './core';

type ApiCore = ReturnType<typeof createApiCore>;

const NOT_STORED = 'preferences_not_stored';

async function notStored(res: Response): Promise<boolean> {
  if (res.status !== 404) return false;
  const body = (await res.json().catch(() => null)) as { error?: unknown } | null;
  return body?.error === NOT_STORED;
}

/** The two preference calls, through an editor's own api core. */
export function createStoredPreferences({
  apiFetch,
  apiHeaders,
}: Pick<ApiCore, 'apiFetch' | 'apiHeaders'>) {
  // The stored preferences; 'not_stored' when this deployment keeps none; null when they could not
  // be read (offline, the api or the accounts Worker unreachable), and the caller keeps the cache.
  async function apiGetPreferences(
    ownerId: string,
  ): Promise<Record<string, unknown> | 'not_stored' | null> {
    try {
      const res = await apiFetch(`${API_BASE}/preferences`, {
        headers: await apiHeaders(ownerId),
      });
      if (await notStored(res)) return 'not_stored';
      if (!res.ok) return null;
      const body = (await res.json()) as { prefs?: unknown };
      if (!body.prefs || typeof body.prefs !== 'object' || Array.isArray(body.prefs)) return null;
      return body.prefs as Record<string, unknown>;
    } catch {
      return null;
    }
  }

  // Sends a patch: each key takes its value whole, null deletes it, and keys left out stay. 'saved' once the
  // api confirmed it; 'refused' for a refusal or a network failure, after which the editor's preferences-sync
  // keeps this device's copy until a save lands. Never throws.
  async function apiPutPreferences(
    ownerId: string,
    patch: Record<string, unknown>,
  ): Promise<'saved' | 'refused' | 'not_stored'> {
    try {
      const res = await apiFetch(`${API_BASE}/preferences`, {
        method: 'PUT',
        headers: await apiHeaders(ownerId, { body: true }),
        body: JSON.stringify({ prefs: patch }),
        // A patch is a few KB at most, and the save the page sends as it closes must outlive the page.
        keepalive: true,
      });
      if (res.ok) return 'saved';
      if (await notStored(res)) return 'not_stored';
      // No toast: the toggle has already taken effect here, and the next load retries.
      console.warn(`[preferences] save-refused status=${res.status}`);
      return 'refused';
    } catch {
      return 'refused';
    }
  }

  return { apiGetPreferences, apiPutPreferences };
}
