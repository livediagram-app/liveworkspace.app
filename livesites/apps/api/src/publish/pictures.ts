// A site's pictures for a publish (docs/specs/040-publishing/blueprints/publish-api.md "The publish, step by step" 3):
// each address a site names, read once from the media service (the site's own pictures) or the web (an https
// address), sized from its header, and stored once per site at `sites/<siteId>/media/<sha>`. Remembered in
// `publish_pictures`, so a publish after the first reads nothing again.

import {
  imageDimensions,
  parsePictureAddress,
  sniffImageType,
  type MediaClient,
} from '@liveworkspace/media';
import { readCappedBody } from '@liveworkspace/api-kit/request-body';
import type { PublicFetchOptions } from '@liveworkspace/api-kit/public-fetch';
import type { ImageAsset } from '@livesites/site-build';
import { PICTURE_MAX_BYTES, PICTURES_MAX } from './constants';
import { fetchWebFile, keepSiteFile } from './site-files';

export type PictureSource = {
  /** A picture of the media service by id, with its owner as the service knows them; null when it isn't there.
   *  `source`: the connected item it is read for, else it is the site's. */
  media: (
    imageId: string,
    source?: string | null,
  ) => Promise<{ owner: string; bytes: Uint8Array } | null>;
  /** The addresses connected content gave this publish: each names the item it is from. */
  connected?: ReadonlySet<string>;
  /** The media owners whose pictures this site may publish (its owner's). */
  owners: ReadonlySet<string>;
  /** Picture ids the site places (its reference index), which it may publish whoever uploaded them. */
  placed: ReadonlySet<string>;
  /** An https picture from elsewhere. */
  web: (url: string) => Promise<Uint8Array | null>;
};

/** The item a picture from connected content is read for: the one its address names (`?d=`), which may hold its
 *  space's own copy (media.md "Pictures follow their file"). Null for any other address, which the site typed and so
 *  never chooses the item: it is read for the site. */
export const sourceOfPicture = (address: string, connected: ReadonlySet<string>): string | null =>
  connected.has(address) ? (parsePictureAddress(address)?.itemId ?? null) : null;

/** The media service's pictures for a publish of `siteId`, read by id and named for their source, else the site. */
export const mediaPictures =
  (media: MediaClient | null, siteId: string): PictureSource['media'] =>
  async (id, source) => {
    if (!media) return null;
    const got = await media.bytes(id, source ?? siteId);
    if (!got?.body) return null;
    const bytes = await readCappedBody(got.body as ReadableStream<Uint8Array>, PICTURE_MAX_BYTES);
    return bytes ? { owner: got.owner, bytes } : null;
  };

export type PicturesResult = { images: Record<string, ImageAsset>; failed: string[] };

/** An https picture, refused past 25 MB, after 15 s, or when it isn't one. AVIF isn't asked for: it can't be kept,
 *  and a CDN that offers it (Vimeo's stills) would answer with it. */
export const fetchWebPicture = (url: string, options?: Partial<PublicFetchOptions>) =>
  fetchWebFile(url, 'image/webp,image/png,image/jpeg,image/gif;q=0.8', options);

/** The picture id a site-relative or livesites address names, or null for one from elsewhere. */
export function mediaIdOf(address: string, ownOrigins: readonly string[]): string | null {
  const a = address.trim();
  if (/^https?:\/\//i.test(a) && !ownOrigins.some((o) => a.startsWith(`${o}/`))) return null;
  if (!a.includes('/api/images/')) return null;
  return parsePictureAddress(a)?.imageId ?? null;
}

/** The bytes of a `data:` picture, or null. */
function fromDataUrl(address: string): Uint8Array | null {
  const at = address.indexOf(';base64,');
  try {
    return at < 0 ? null : Uint8Array.from(atob(address.slice(at + 8)), (c) => c.charCodeAt(0));
  } catch {
    return null;
  }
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
  /** Null to check only: nothing is written, and nothing remembered as kept. */
  bucket: R2Bucket | null,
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
    if (address.startsWith('data:image/')) {
      // A small picture of one of our own files (an embed's), kept as any other is.
      bytes = fromDataUrl(address);
    } else if (id) {
      const got = await source.media(id, sourceOfPicture(address, source.connected ?? new Set()));
      // Only the site owner's pictures, or ones the site places: an address can't publish someone else's.
      if (got && (source.owners.has(got.owner) || source.placed.has(id))) bytes = got.bytes;
    } else if (/^https:\/\//i.test(address)) {
      bytes = await source.web(address);
    }
    const type = bytes ? sniffImageType(bytes) : null;
    const size = bytes && type ? imageDimensions(bytes, type) : null;
    if (!bytes || !type || !size) {
      failed.push(address);
      continue;
    }
    const sha = await keepSiteFile(bucket, siteId, bytes, type, {
      width: String(size.width),
      height: String(size.height),
    });
    const asset: ImageAsset = {
      sha,
      width: size.width,
      height: size.height,
      contentType: type,
      bytes: bytes.byteLength,
    };
    images[address] = asset;
    if (!bucket) continue;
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
