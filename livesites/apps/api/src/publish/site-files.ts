// A site's own copies of the files it names (docs/specs/040-publishing/blueprints/publish-api.md "The publish, step by
// step" 3), for its pictures (pictures.ts) and its background videos (videos.ts): fetched from the web, and kept once
// per site under the hash of their bytes.

import { fetchPublicBytes, type PublicFetchOptions } from '@liveworkspace/api-kit/public-fetch';
import { sha256Hex } from '@livesites/site-build';
import { FETCH_TIMEOUT_MS, PICTURE_MAX_BYTES } from './constants';

/** An https file, or null when it can't be had: refused past 25 MB or after 15 s. Read only through api-kit's
 *  SSRF-safe fetch (architecture.md "Fetching a URL someone gave"): https on 443 to a public address, each redirect
 *  checked. */
export async function fetchWebFile(
  url: string,
  accept: string,
  options: Partial<PublicFetchOptions> = {},
): Promise<Uint8Array | null> {
  if (!/^https:\/\//i.test(url)) return null;
  const got = await fetchPublicBytes(url, {
    maxBytes: PICTURE_MAX_BYTES,
    timeoutMs: FETCH_TIMEOUT_MS,
    headers: { Accept: accept },
    ...options,
  });
  return got.ok ? got.bytes : null;
}

/** Keeps a file at `sites/<siteId>/media/<sha>`, once, answering its hash. With no bucket (a check of a site whose
 *  files were deleted, files-turn.ts) it answers the hash and writes nothing. */
export async function keepSiteFile(
  bucket: R2Bucket | null,
  siteId: string,
  bytes: Uint8Array,
  contentType: string,
  customMetadata?: Record<string, string>,
): Promise<string> {
  const sha = await sha256Hex(bytes);
  const key = `sites/${siteId}/media/${sha}`;
  if (bucket && !(await bucket.head(key)))
    await bucket.put(key, bytes, {
      httpMetadata: { contentType, cacheControl: 'public, max-age=31536000, immutable' },
      ...(customMetadata ? { customMetadata } : {}),
    });
  return sha;
}
