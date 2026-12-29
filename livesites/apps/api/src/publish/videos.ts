// A site's background videos for a publish (docs/specs/040-publishing/publishing.md "Videos"): each link a site's
// backgrounds play, fetched once from the web, checked to be an MP4 or WebM by its first bytes, capped at 25 MB, and
// stored once per site at `sites/<siteId>/media/<sha>`, as pictures are. Remembered in `publish_pictures` under a
// `video:` key (no table of its own), so a publish after the first reads nothing again. One that can't be fetched is
// left out of the build, its poster shown.

import { fetchPublicBytes, type PublicFetchOptions } from '@liveworkspace/api-kit/public-fetch';
import { sha256Hex, type VideoAsset } from '@livesites/site-build';
import { FETCH_TIMEOUT_MS, PICTURE_MAX_BYTES, VIDEOS_MAX } from './constants';

export type VideosResult = { videos: Record<string, VideoAsset>; failed: string[] };

/** A video's type from its first bytes: an ISO media file (`ftyp` box) is MP4, an EBML header WebM. */
export function sniffVideoType(bytes: Uint8Array): 'video/mp4' | 'video/webm' | null {
  if (bytes.length >= 12 && String.fromCharCode(...bytes.slice(4, 8)) === 'ftyp')
    return 'video/mp4';
  if (
    bytes.length >= 4 &&
    bytes[0] === 0x1a &&
    bytes[1] === 0x45 &&
    bytes[2] === 0xdf &&
    bytes[3] === 0xa3
  )
    return 'video/webm';
  return null;
}

/** An https video, refused past 25 MB (the picture cap), after 15 s, or when it isn't one. Read only through api-kit's
 *  SSRF-safe fetch, as a picture is (pictures.ts). */
export async function fetchWebVideo(
  url: string,
  options: Partial<PublicFetchOptions> = {},
): Promise<Uint8Array | null> {
  if (!/^https:\/\//i.test(url)) return null;
  const got = await fetchPublicBytes(url, {
    maxBytes: PICTURE_MAX_BYTES,
    timeoutMs: FETCH_TIMEOUT_MS,
    headers: { Accept: 'video/mp4,video/webm;q=0.9' },
    ...options,
  });
  return got.ok ? got.bytes : null;
}

type Cached = { address: string; sha: string; content_type: string; bytes: number };

const keyOf = (address: string) => `video:${address}`;

export async function ensureVideos(
  db: D1Database,
  bucket: R2Bucket,
  siteId: string,
  addresses: readonly string[],
  web: (url: string) => Promise<Uint8Array | null>,
): Promise<VideosResult> {
  const videos: Record<string, VideoAsset> = {};
  const wanted = addresses.slice(0, VIDEOS_MAX);
  const failed = addresses.slice(VIDEOS_MAX);
  const known = new Map<string, Cached>();
  if (wanted.length) {
    const { results } = await db
      .prepare(
        `SELECT address, sha, content_type, bytes FROM publish_pictures WHERE address IN (${wanted.map(() => '?').join(',')})`,
      )
      .bind(...wanted.map(keyOf))
      .all<Cached>();
    for (const r of results) known.set(r.address, r);
  }
  for (const address of wanted) {
    const hit = known.get(keyOf(address));
    if (hit) {
      videos[address] = { sha: hit.sha, contentType: hit.content_type, bytes: hit.bytes };
      continue;
    }
    const bytes = await web(address);
    const type = bytes ? sniffVideoType(bytes) : null;
    if (!bytes || !type) {
      console.warn('[publish] video unreadable', { siteId, reason: bytes ? 'not_video' : 'fetch' });
      failed.push(address);
      continue;
    }
    const sha = await sha256Hex(bytes);
    const key = `sites/${siteId}/media/${sha}`;
    if (!(await bucket.head(key)))
      await bucket.put(key, bytes, {
        httpMetadata: { contentType: type, cacheControl: 'public, max-age=31536000, immutable' },
      });
    videos[address] = { sha, contentType: type, bytes: bytes.byteLength };
    await db
      .prepare(
        `INSERT INTO publish_pictures (address, sha, width, height, content_type, bytes) VALUES (?, ?, 0, 0, ?, ?)
         ON CONFLICT (address) DO UPDATE SET sha = excluded.sha, content_type = excluded.content_type,
           bytes = excluded.bytes`,
      )
      .bind(keyOf(address), sha, type, bytes.byteLength)
      .run();
  }
  return { videos, failed };
}
