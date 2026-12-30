// Host to site to build (docs/specs/040-publishing/hosting.md "Finding a site"): two KV reads, each behind a 30 s
// in-memory cache per isolate, misses included (blueprint DEFAULTS P9), so a busy site costs no KV read a request.

import {
  hostKey,
  readHostRecord,
  readSiteRecord,
  siteKey,
  type HostRecord,
  type SiteRecord,
} from '@livesites/api-schema/publish';

export const LOOKUP_TTL_MS = 30_000;
/** Keep the cache bounded: a scan of random names must not grow an isolate's memory without end. */
const CACHE_MAX = 5_000;

type Entry<T> = { value: T | null; at: number };
const hosts = new Map<string, Entry<HostRecord>>();
const sites = new Map<string, Entry<SiteRecord>>();

function remember<T>(cache: Map<string, Entry<T>>, key: string, value: T | null, now: number) {
  if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value as string);
  cache.set(key, { value, at: now });
}

async function cached<T>(
  cache: Map<string, Entry<T>>,
  key: string,
  kv: KVNamespace,
  read: (v: unknown) => T | null,
  now: number,
): Promise<T | null> {
  const hit = cache.get(key);
  if (hit && now - hit.at < LOOKUP_TTL_MS) return hit.value;
  // KV's own edge cache holds the value too (cacheTtl 30 s), so a cold isolate rarely reaches storage.
  const raw = await kv.get(key, { type: 'json', cacheTtl: 30 });
  const value = read(raw);
  remember(cache, key, value, now);
  return value;
}

export function lookupHost(
  kv: KVNamespace,
  host: string,
  now = Date.now(),
): Promise<HostRecord | null> {
  return cached(hosts, hostKey(host), kv, readHostRecord, now);
}

export function lookupSite(
  kv: KVNamespace,
  siteId: string,
  now = Date.now(),
): Promise<SiteRecord | null> {
  return cached(sites, siteKey(siteId), kv, readSiteRecord, now);
}

/** Tests start from an empty cache. */
export function clearLookupCache() {
  hosts.clear();
  sites.clear();
}
