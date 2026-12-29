// A site's pictures for a publish (docs/specs/040-publishing/blueprints/publish-api.md "The publish, step by step" 3):
// each address a site names, read once from the media service (the site's own pictures) or the web (an https
// address), sized from its header, and stored once per site at `sites/<siteId>/media/<sha>`. Remembered in
// `publish_pictures`, so a publish after the first reads nothing again.

import {
  imageDimensions,
  isAcceptedImageType,
  parsePictureAddress,
  sniffImageType,
  type AcceptedImageType,
} from '@liveworkspace/media';
import { fetchPublicBytes, type PublicFetchOptions } from '@liveworkspace/api-kit/public-fetch';
import { sha256Hex, type ImageAsset } from '@livesites/site-build';
import { FETCH_TIMEOUT_MS, PICTURE_MAX_BYTES, PICTURES_MAX } from './constants';

export type PictureSource = {
  /** A picture of the media service by id, with its owner as the service knows them; null when it isn't there. */
  media: (imageId: string) => Promise<{ owner: string; bytes: Uint8Array } | null>;
  /** The media owners whose pictures this site may publish (its owner's). */
  owners: ReadonlySet<string>;
  /** Picture ids the site places (its reference index), which it may publish whoever uploaded them. */
  placed: ReadonlySet<string>;
  /** An https picture from elsewhere. */
  web: (url: string) => Promise<Uint8Array | null>;
};

export type PicturesResult = { images: Record<string, ImageAsset>; failed: string[] };

async function readCapped(res: Response): Promise<Uint8Array | null> {
  const declared = Number(res.headers.get('content-length'));
  if (Number.isFinite(declared) && declared > PICTURE_MAX_BYTES) return null;
  const reader: ReadableStreamDefaultReader<Uint8Array> | undefined = res.body?.getReader();
  if (!reader) return null;
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > PICTURE_MAX_BYTES) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const out = new Uint8Array(total);
  let at = 0;
  for (const c of chunks) {
    out.set(c, at);
    at += c.byteLength;
  }
  return out;
}

/** An https picture, refused past 25 MB, after 15 s, or when it isn't one. Read only through api-kit's SSRF-safe fetch
 *  (architecture.md "Fetching a URL someone gave"): https on 443 to a public address, each redirect checked. */
export async function fetchWebPicture(
  url: string,
  options: Partial<PublicFetchOptions> = {},
): Promise<Uint8Array | null> {
  if (!/^https:\/\//i.test(url)) return null;
  const got = await fetchPublicBytes(url, {
    maxBytes: PICTURE_MAX_BYTES,
    timeoutMs: FETCH_TIMEOUT_MS,
    headers: { Accept: 'image/avif,image/webp,image/png,image/jpeg,image/gif;q=0.8' },
    ...options,
  });
  return got.ok ? got.bytes : null;
}

/** Reads a stream from the media service into bytes, capped. */
export async function bytesOfStream(body: ReadableStream | null): Promise<Uint8Array | null> {
  if (!body) return null;
  return readCapped(new Response(body));
}

/** The picture id a site-relative or livesites address names, or null for one from elsewhere. */
export function mediaIdOf(address: string, ownOrigins: readonly string[]): string | null {
  const a = address.trim();
  if (/^https?:\/\//i.test(a) && !ownOrigins.some((o) => a.startsWith(`${o}/`))) return null;
  if (!a.includes('/api/images/')) return null;
  return parsePictureAddress(a)?.imageId ?? null;
}

type Cached = {
  address: string;
  sha: string;
  width: number;
  height: number;
  content_type: string;
  bytes: number;
};

export async function ensurePictures(
  db: D1Database,
  bucket: R2Bucket,
  siteId: string,
  addresses: readonly string[],
  source: PictureSource,
  ownOrigins: readonly string[],
): Promise<PicturesResult> {
  const images: Record<string, ImageAsset> = {};
  const failed: string[] = [];
  const wanted = addresses.slice(0, PICTURES_MAX);
  failed.push(...addresses.slice(PICTURES_MAX));
  const known = new Map<string, Cached>();
  if (wanted.length) {
    const { results } = await db
      .prepare(
        `SELECT * FROM publish_pictures WHERE address IN (${wanted.map(() => '?').join(',')})`,
      )
      .bind(...wanted)
      .all<Cached>();
    for (const r of results) known.set(r.address, r);
  }
  for (const address of wanted) {
    const hit = known.get(address);
    if (hit) {
      images[address] = {
        sha: hit.sha,
        width: hit.width,
        height: hit.height,
        contentType: hit.content_type,
        bytes: hit.bytes,
      };
      continue;
    }
    let bytes: Uint8Array | null = null;
    const id = mediaIdOf(address, ownOrigins);
    if (id) {
      const got = await source.media(id);
      // Only the site owner's pictures, or ones the site places: an address can't publish someone else's.
      if (got && (source.owners.has(got.owner) || source.placed.has(id))) bytes = got.bytes;
    } else if (/^https:\/\//i.test(address)) {
      bytes = await source.web(address);
    }
    const type: AcceptedImageType | null = bytes ? sniffImageType(bytes) : null;
    const size = bytes && type ? imageDimensions(bytes, type) : null;
    if (!bytes || !type || !isAcceptedImageType(type) || !size) {
      failed.push(address);
      continue;
    }
    const sha = await sha256Hex(bytes);
    const key = `sites/${siteId}/media/${sha}`;
    if (!(await bucket.head(key))) {
      await bucket.put(key, bytes, {
        httpMetadata: { contentType: type, cacheControl: 'public, max-age=31536000, immutable' },
        customMetadata: { width: String(size.width), height: String(size.height) },
      });
    }
    const asset: ImageAsset = {
      sha,
      width: size.width,
      height: size.height,
      contentType: type,
      bytes: bytes.byteLength,
    };
    images[address] = asset;
    await db
      .prepare(
        `INSERT INTO publish_pictures (address, sha, width, height, content_type, bytes) VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT (address) DO UPDATE SET sha = excluded.sha, width = excluded.width, height = excluded.height,
           content_type = excluded.content_type, bytes = excluded.bytes`,
      )
      .bind(address, sha, size.width, size.height, type, bytes.byteLength)
      .run();
  }
  return { images, failed };
}
