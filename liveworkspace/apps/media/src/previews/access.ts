// Who may see a preview (liveworkspace/docs/specs/006-media/previews.md): the index decides, with the same rule it applies to the
// item itself. The service asks it once per request, through the INDEX service binding: one indexed read.

import {
  INDEX_API_URL,
  isItemApp,
  SHARE_CODE_HEADER,
  SHARE_PASSWORD_HEADER,
  type ItemApp,
  type ItemRead,
  type ShareResolution,
} from '@liveworkspace/index-client';
import { namedVisitorHeaders, visitorIpOf } from '@liveworkspace/api-kit/client-ip';
import type { Env } from '../env';
import { withoutTrailingSlashes } from '@liveworkspace/api-schema/url-slashes';

// What a preview needs to know about its item, as the caller reaches it.
export type PreviewItem = {
  app: ItemApp;
  id: string;
  title: string;
  // The index's last change of the item: the version a stored preview must be fresh for.
  updatedAt: number;
  // The item's summary says its first tab has nothing to draw.
  empty: boolean;
  // The one tab the caller's link confines them to.
  tabId: string | null;
  // The public link (a Community post's) the caller reaches it through, when that is their only way in.
  publicCode: string | null;
  // Reached through a website's link (previews.md "A site's link"): drawn with no comments and nobody named.
  site: boolean;
};

// The visitor's network has tried too many wrong share codes or passwords: how long the index asks them to wait.
export type Limited = { limited: true; retryAfter: string };

// `denied`: no such item, or no access (it answers as missing); `unavailable`: the index could not be asked.
type Refused = 'denied' | 'unavailable' | Limited;
export type Reach = PreviewItem | Refused;

export const isRefused = (reach: Reach): reach is Refused =>
  typeof reach === 'string' || 'limited' in reach;

// How long the index may take before the preview gives up.
const INDEX_TIMEOUT_MS = 5_000;

function indexFetch(env: Env, path: string, headers: Headers): Promise<Response> {
  const base = withoutTrailingSlashes(env.INDEX_URL || INDEX_API_URL);
  const init: RequestInit = { headers, signal: AbortSignal.timeout(INDEX_TIMEOUT_MS) };
  return env.INDEX ? env.INDEX.fetch(`${base}${path}`, init) : fetch(`${base}${path}`, init);
}

async function ask<T>(
  env: Env,
  path: string,
  headers: Headers,
): Promise<{ read: T } | { refused: Refused }> {
  let res: Response;
  try {
    res = await indexFetch(env, path, headers);
  } catch (err) {
    console.warn('[previews] index unreachable', String(err));
    return { refused: 'unavailable' };
  }
  if (!res.ok) {
    await res.body?.cancel();
    if (res.status === 429)
      return { refused: { limited: true, retryAfter: res.headers.get('Retry-After') ?? '60' } };
    return { refused: res.status >= 500 ? 'unavailable' : 'denied' };
  }
  try {
    return { read: (await res.json()) as T };
  } catch {
    return { refused: 'unavailable' };
  }
}

function previewItem(
  item: ItemRead['item'],
  tabId: string | null,
  publicCode: string | null,
  site: boolean,
): PreviewItem | 'denied' {
  if (!isItemApp(item.app)) return 'denied';
  return {
    app: item.app,
    id: item.id,
    title: item.title,
    updatedAt: item.updatedAt,
    empty: item.summary?.empty === true,
    tabId,
    publicCode,
    site,
  };
}

// Whose network a wrong share code or password counts against, named to the index beside this service's key there.
const visitorHeaders = (env: Env, request: Request): Headers =>
  new Headers(namedVisitorHeaders(visitorIpOf(request), env.INDEX_KEY_MEDIA));

// An item as the caller reaches it: their token, and the share code and password they came in by.
export async function reachItem(env: Env, request: Request, id: string): Promise<Reach> {
  const headers = visitorHeaders(env, request);
  for (const name of ['Authorization', SHARE_CODE_HEADER, SHARE_PASSWORD_HEADER]) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  const answer = await ask<ItemRead>(env, `/items/${encodeURIComponent(id)}`, headers);
  if ('refused' in answer) return answer.refused;
  const { read } = answer;
  return previewItem(read.item, read.tabId ?? null, read.publicCode ?? null, read.site === true);
}

// What a share link shows someone with nothing but its code: an anonymous resolve, so nothing is recorded for
// anyone. An unknown, revoked or expired code, an item in the Trash and an item behind a share password (an <img>
// cannot send one) are all `denied`.
export async function reachLink(env: Env, request: Request, code: string): Promise<Reach> {
  const answer = await ask<ShareResolution>(
    env,
    `/share/${encodeURIComponent(code)}`,
    visitorHeaders(env, request),
  );
  if ('refused' in answer) return answer.refused;
  const resolved = answer.read;
  return previewItem(
    resolved.item,
    resolved.tabId,
    resolved.public ? code : null,
    resolved.siteId !== undefined,
  );
}
