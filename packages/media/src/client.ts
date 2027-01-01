// The media service as an app's Worker calls it (liveworkspace/docs/specs/006-media/media.md "Using it from an app"):
// one typed method per route, each carrying the app's name and key. Answers that aren't a success come
// back as `{ ok: false, status, body }` rather than throwing, because most of them (a full gallery, an
// unsupported file) are answers the app passes on to its editor as they are.

import { MEDIA_UNREACHED, readMediaAnswer, type MediaAnswer } from './answer';
import { mediaReadError, MediaUnavailableError } from './unavailable';
import type { MediaApp } from './apps';
import { LIBRARY_PATH } from './library';
import { libraryCalls } from './library-client';
import { unusedImageIdsParam, type MediaUnusedResponse } from './unused';
import { walkthroughCalls } from './walkthrough-client';
import { PREVIEW_VERSION_HEADER, type PreviewAppearance } from './previews';
import {
  IMAGE_HEIGHT_HEADER,
  IMAGE_NAME_HEADER,
  IMAGE_SHA256_HEADER,
  IMAGE_SOURCE_HEADER,
  MEDIA_DOCUMENT_HEADER,
  MEDIA_ITEM_OWNER_HEADER,
  IMAGE_WIDTH_HEADER,
  MEDIA_ADMIN_PARAM,
  MEDIA_API_URL,
  MEDIA_APP_HEADER,
  MEDIA_OWNER_HEADER,
  MEDIA_VIEWER_PARAM,
  type ImageSource,
  type MediaImageResponse,
  type MediaListResponse,
  type MediaMergeResponse,
  type MediaRefsSync,
  type MediaReleaseResponse,
  type MediaUploadResponse,
  type MediaUsageResponse,
} from './wire';

// An answer that does not read as JSON comes back as a 502 `media_unreadable` (./answer.ts), never as the caller's
// input refused.
export type MediaResult<T> = MediaAnswer<T>;

export type MediaUpload = {
  owner: string;
  // Who uploads it, as a media owner (see MEDIA_VIEWER_PARAM).
  viewer?: string | null;
  bytes: ArrayBuffer | ReadableStream<Uint8Array>;
  contentType: string;
  byteSize: number;
  width: number;
  height: number;
  originalName?: string | null;
  // Only for the owner's own editor (see IMAGE_SHA256_HEADER).
  sha256?: string | null;
  // The document it is uploaded for, when the server holds that document (see MEDIA_DOCUMENT_HEADER).
  document?: string | null;
  // The tool that uploads it, for an MCP or CLI upload (see IMAGE_SOURCE_HEADER).
  source?: ImageSource | null;
  // The owner scope of the item it is uploaded for (see MEDIA_ITEM_OWNER_HEADER), from the app's own grant read.
  itemOwner?: string | null;
};

// The bytes of an image, and whose it is.
export type MediaBytes = { owner: string; contentType: string; body: ReadableStream | null };

export type MediaClientOptions = {
  app: MediaApp;
  key: string;
  // The service's API, when not production's (staging's, or a local one).
  url?: string | null;
  fetch?: typeof fetch;
};

export function createMediaClient({ app, key, url, fetch: doFetch = fetch }: MediaClientOptions) {
  const base = url || MEDIA_API_URL;
  // A fetch that rejects (the binding and MEDIA_URL both out of reach) is the service unreached, not a bug in the call.
  const call = async (path: string, init: RequestInit = {}, search?: Record<string, string>) => {
    const query = search ? `?${new URLSearchParams(search)}` : '';
    const headers = new Headers(init.headers);
    headers.set('Authorization', `Bearer ${key}`);
    headers.set(MEDIA_APP_HEADER, app);
    try {
      return await doFetch(`${base}/app${path}${query}`, { ...init, headers });
    } catch (err) {
      throw new MediaUnavailableError(`${init.method ?? 'GET'} ${path.split('/')[1]}`, null, {
        cause: err,
      });
    }
  };
  // The same where the caller reads the answer: unreached is the service failing (a 503), as its own 5xx is, so a
  // gallery, an upload, the Library and a walkthrough say so and no app counts a crash for it.
  const ask: typeof call = async (path, init, search) => {
    try {
      return await call(path, init, search);
    } catch (err) {
      console.warn('[media] unreached', {
        error: String(err),
        cause: String((err as Error).cause),
      });
      return Response.json({ error: MEDIA_UNREACHED }, { status: 503 });
    }
  };
  const json = readMediaAnswer;
  const asked = (owner: string, viewer?: string | null) => ({
    owner,
    ...(viewer && viewer !== owner ? { [MEDIA_VIEWER_PARAM]: viewer } : {}),
  });
  const named = (document?: string | null) => (document ? { document } : undefined);
  const send = (method: string, value: unknown): RequestInit => ({
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(value),
  });

  return {
    /** The owner's gallery, from every app, newest first, as `viewer` sees it: who is asking, always named for a team's
     *  gallery (see MEDIA_VIEWER_PARAM). */
    list: async (owner: string, viewer?: string | null) =>
      json<MediaListResponse>(await ask('/images', {}, asked(owner, viewer))),

    /** Store a file in the owner's gallery, or answer the one they already have with those bytes. */
    upload: async (input: MediaUpload) => {
      const headers = new Headers({
        'Content-Type': input.contentType,
        'Content-Length': String(input.byteSize),
        [IMAGE_WIDTH_HEADER]: String(input.width),
        [IMAGE_HEIGHT_HEADER]: String(input.height),
      });
      if (input.originalName)
        headers.set(IMAGE_NAME_HEADER, encodeURIComponent(input.originalName));
      if (input.sha256) headers.set(IMAGE_SHA256_HEADER, input.sha256);
      if (input.document) headers.set(MEDIA_DOCUMENT_HEADER, input.document);
      if (input.source) headers.set(IMAGE_SOURCE_HEADER, input.source);
      if (input.itemOwner) headers.set(MEDIA_ITEM_OWNER_HEADER, input.itemOwner);
      const res = await ask(
        '/images',
        { method: 'POST', headers, body: input.bytes, duplex: 'half' } as RequestInit,
        asked(input.owner, input.viewer),
      );
      return json<MediaUploadResponse>(res);
    },

    /** One image and its owner, or null when there is none. `document`: the item it is read for, which may hold its
     *  space's own copy in its place (media.md "Pictures follow their file"). Throws MediaUnavailableError when the service fails or
     *  can't be reached (./unavailable.ts), a plain error for any other answer. */
    get: async (id: string, document?: string | null): Promise<MediaImageResponse | null> => {
      const res = await call(`/images/${encodeURIComponent(id)}`, {}, named(document));
      if (res.status === 404) return null;
      const out = await json<MediaImageResponse>(res);
      if (!out.ok) throw mediaReadError('GET image', out.status);
      return out.value;
    },

    /** An image's bytes and its owner, or null when there is none. The app decides who may see them. Throws as `get`
     *  does. */
    bytes: async (id: string, document?: string | null): Promise<MediaBytes | null> => {
      const res = await call(`/images/${encodeURIComponent(id)}/bytes`, {}, named(document));
      if (res.status === 404) return null;
      if (!res.ok) {
        await res.body?.cancel().catch(() => {});
        throw mediaReadError('GET bytes', res.status);
      }
      return {
        owner: res.headers.get(MEDIA_OWNER_HEADER) ?? '',
        contentType: res.headers.get('Content-Type') ?? 'application/octet-stream',
        body: res.body,
      };
    },

    /** Delete one of the owner's images. Documents that place it show a broken picture. From the caller's own gallery,
     *  a picture everyone in their space sees is `403 admin_only` until `admin` says they are its admin. */
    remove: async (
      owner: string,
      id: string,
      { viewer, admin }: { viewer?: string | null; admin?: boolean } = {},
    ) =>
      json<{ ok: true }>(
        await ask(
          `/images/${encodeURIComponent(id)}`,
          { method: 'DELETE' },
          { ...asked(owner, viewer), ...(admin ? { [MEDIA_ADMIN_PARAM]: '1' } : {}) },
        ),
      ),

    /** A document no longer places a picture it was uploaded for: the service deletes it now when nothing else could
     *  place it, and answers why it kept it otherwise (media.md "Releases"). */
    release: async (id: string, document: string) =>
      json<MediaReleaseResponse>(
        await ask(`/images/${encodeURIComponent(id)}/release`, { method: 'POST' }, { document }),
      ),

    /** Which documents, in any app, place each of the owner's images. */
    usage: async (owner: string, viewer?: string | null) =>
      json<MediaUsageResponse>(await ask('/usage', {}, asked(owner, viewer))),

    /** Which of the owner's images of `ids` nothing but `document` (in this app) uses: no other document's
     *  reference in any app, no Library item's and no unconfirmed one (media.md "Unused after a delete"). */
    unused: async (
      owner: string,
      document: string,
      ids: readonly string[],
      viewer?: string | null,
    ) =>
      json<MediaUnusedResponse>(
        await ask(
          '/unused',
          {},
          { ...asked(owner, viewer), document, ids: unusedImageIdsParam(ids) },
        ),
      ),

    /** Of `images`, those `document` names and now holds as another picture, by the id it names: what a copy of it must
     *  name instead (./held-pictures.ts). */
    held: async (document: string, images: readonly string[]) =>
      json<{ held: Record<string, string> }>(
        await ask('/held', send('POST', { document, images: [...images] })),
      ),

    /** Tell the service which images each document places now. */
    syncRefs: async (sync: MediaRefsSync) =>
      json<{ ok: true }>(await call('/refs', send('POST', sync))),

    /** A guest signed up: move their images to the account. */
    mergeOwner: async (from: string, to: string) =>
      json<MediaMergeResponse>(await call('/owners/merge', send('POST', { from, to }))),

    /** An item purged: delete every preview the service keeps of it (liveworkspace/docs/specs/006-media/previews.md "Purging").
     *  Only this app's items. Answers how many objects went. */
    deletePreviews: async (itemId: string) =>
      json<{ deleted: number }>(
        await call(`/previews/${encodeURIComponent(itemId)}`, { method: 'DELETE' }),
      ),

    /** A file this app's item `hostId` embeds, drawn as SVG (previews.md "An embedded file's picture"): with the
     *  index's `updatedAt` it is fresh for, or null when the file is outside the item's scope or has nothing to draw.
     *  Throws when the service, the index or the file's app could not be asked. */
    embedPreview: async (
      hostId: string,
      itemId: string,
      appearance: PreviewAppearance,
    ): Promise<{ svg: string; version: number } | null> => {
      const res = await call(
        `/embeds/${encodeURIComponent(hostId)}/${encodeURIComponent(itemId)}`,
        {},
        { appearance },
      );
      if (res.status === 404) {
        await res.body?.cancel();
        return null;
      }
      if (!res.ok) {
        await res.body?.cancel();
        throw new Error(`media: GET embed preview answered ${res.status}`);
      }
      const version = Number(res.headers.get(PREVIEW_VERSION_HEADER));
      return { svg: await res.text(), version: Number.isFinite(version) ? version : 0 };
    },

    /** An account deleted: delete every image it uploaded, in every app. */
    forgetOwner: async (owner: string) =>
      json<{ deleted: number }>(
        await call(`/owners/${encodeURIComponent(owner)}`, { method: 'DELETE' }),
      ),

    /** The Library (liveworkspace/docs/specs/006-media/libraries.md): Personal and team items every app reads. */
    library: libraryCalls(async <T>(path: string, body: unknown) =>
      json<T>(await ask(`${LIBRARY_PATH}${path}`, send('POST', body))),
    ),

    /** Walkthroughs (liveworkspace/docs/specs/006-media/walkthroughs.md): the narrated recordings of the canvas apps. */
    walkthroughs: walkthroughCalls(ask, call),
  };
}

export type MediaClient = ReturnType<typeof createMediaClient>;
