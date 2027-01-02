// The media service, which keeps every file's bytes (liveworkspace/docs/specs/006-media/files.md "The two services"): the
// index asks it to copy them for a copied item and to drop them for a purged one, through the MEDIA binding with the key
// the two share.

import type { AppCallResult } from '../app-calls';
import type { Env } from '../env';

// Reached through the binding: the host is never looked up.
const FILES_URL = 'https://media/api/media/internal/files/';
// A copy streams up to 50 MB from the bucket into it again.
const COPY_TIMEOUT_MS = 60_000;
const DROP_TIMEOUT_MS = 10_000;

async function ask(
  env: Env,
  method: 'POST' | 'DELETE',
  path: string,
  timeoutMs: number,
  body?: unknown,
): Promise<Response | null> {
  const key = env.INDEX_KEY_MEDIA?.trim();
  if (!env.MEDIA || !key) return null;
  try {
    return await env.MEDIA.fetch(`${FILES_URL}${path}`, {
      method,
      headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (error) {
    console.warn('[index] file not taken by media', { error: String(error) });
    return null;
  }
}

/** Drops a purged file's bytes. One it never had is dropped all the same; anything else keeps the tombstone, which the
 *  next run retries. `id`: as a path holds it. */
export async function dropFile(env: Env, id: string): Promise<AppCallResult> {
  const res = await ask(env, 'DELETE', id, DROP_TIMEOUT_MS);
  if (!res) return { ok: false, error: 'media_unavailable' };
  await res.body?.cancel();
  return res.ok ? { ok: true } : { ok: false, error: `status_${res.status}` };
}

/** Copies a file's bytes for the item `to`, into the space `space`. The refusal is media's own answer (its File Storage is
 *  full, say), to pass on as it is. */
export async function copyFile(
  env: Env,
  from: string,
  to: string,
  body: { space: string; uploader: string; name: string },
): Promise<Response | null> {
  const res = await ask(
    env,
    'POST',
    `${encodeURIComponent(from)}/copy-to/${encodeURIComponent(to)}`,
    COPY_TIMEOUT_MS,
    body,
  );
  if (res?.ok) {
    await res.body?.cancel();
    return null;
  }
  if (res && res.status >= 400 && res.status < 500) return res;
  await res?.body?.cancel();
  return new Response(JSON.stringify({ error: 'copy_failed' }), {
    status: 502,
    headers: { 'content-type': 'application/json' },
  });
}
