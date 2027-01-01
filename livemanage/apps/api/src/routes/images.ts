// People's photos and the Image Gallery they are in, in front of the media service, which answers only an app's own server
// (livemanage/docs/specs/006-person/records.md "Making a person").
import { ownSpaceOf } from '@liveworkspace/api-schema/own-space';
import {
  galleryDeleteAnswer,
  galleryListAnswer,
  galleryUsageAnswer,
  type GalleryAnswer,
} from '@liveworkspace/api-kit/image-gallery';
import { imageUploadAllowance, readImageUpload } from '@liveworkspace/api-kit/image-upload';
import {
  ACCEPTED_IMAGE_TYPES,
  IMAGE_SOURCE_HEADER,
  imageSourceOf,
  imageTooLargeBody,
  isGalleryImageId,
  notPictureHeaders,
  ORIGINAL_NAME_MAX,
  uploadGalleryOf,
} from '@liveworkspace/media';
import { MEDIA_APP, mayUsePhoto, mediaClient, teamsOf } from '../media';
import { badRequest, CORS_HEADERS, json, notFound, signInRequired } from '../responses';
import { clientFor, roomOf, type RouteContext } from './context';
import { grantFor } from './persons';

const unavailable = () => json({ error: 'images_unavailable' }, { status: 503 });

/** The file's own name, which the editor sends percent-encoded: a header is Latin-1 only. */
function nameOf(header: string | null): string | null {
  if (header === null) return null;
  let name = header;
  try {
    name = decodeURIComponent(header);
  } catch {
    // Sent as it is.
  }
  return Array.from(name).slice(0, ORIGINAL_NAME_MAX).join('');
}

/** Into the gallery of the person's space (`?d=`), a team's (`?team=`), or the caller's own. */
async function upload(ctx: RouteContext, personId: string): Promise<Response> {
  const { request, env, url, token } = ctx;
  const media = mediaClient(env);
  if (!media) return unavailable();
  const contentType = (request.headers.get('Content-Type') ?? '').toLowerCase();
  if (!(ACCEPTED_IMAGE_TYPES as readonly string[]).includes(contentType))
    return json(
      { error: 'unsupported_type', acceptedTypes: ACCEPTED_IMAGE_TYPES },
      { status: 415 },
    );
  const length = Number(request.headers.get('Content-Length') ?? '0');
  if (!Number.isFinite(length) || length <= 0) return badRequest('Content-Length');
  const d = url.searchParams.get('d');
  const grant = d ? await grantFor(ctx, d) : null;
  if (grant instanceof Response) return grant;
  const item = async () => grant;
  const into = await uploadGalleryOf({
    own: personId,
    team: url.searchParams.get('team'),
    item,
    teams: teamsOf(ctx, personId),
  });
  if (!into) return notFound();
  const allowance = await imageUploadAllowance(env, MEDIA_APP, into.owner, item);
  if (length > allowance.maxBytes)
    return json(imageTooLargeBody(allowance, length), { status: 413 });
  const bytes = await readImageUpload(request, allowance);
  if (!bytes) return json(imageTooLargeBody(allowance, null), { status: 413 });
  const sha = (request.headers.get('X-Image-Sha256') ?? '').toLowerCase();
  const sent = await media.upload({
    owner: into.owner,
    // Their own picture from before their space was an ordinary one is found again.
    viewer: personId,
    ...(allowance.itemOwner ? { itemOwner: allowance.itemOwner } : {}),
    bytes,
    contentType,
    byteSize: bytes.byteLength,
    width: Number(request.headers.get('X-Image-Width') ?? '0'),
    height: Number(request.headers.get('X-Image-Height') ?? '0'),
    originalName: nameOf(request.headers.get('X-Image-Original-Name')),
    // A bare hash is never looked up in a gallery the caller can't see.
    sha256: !token && !into.shared && /^[0-9a-f]{64}$/.test(sha) ? sha : null,
    source: token ? imageSourceOf(request.headers.get(IMAGE_SOURCE_HEADER)) : null,
  });
  if (!sent.ok) {
    if (sent.status !== 401 && sent.status < 500) return json(sent.body, { status: sent.status });
    console.error('[images] media service answered', sent.status, sent.body);
    return unavailable();
  }
  const { app: _app, ...image } = sent.value.image;
  return json({ image, deduped: sent.value.deduped });
}

/** Whether `d`'s file shows this picture to the caller: they can open that person, and it is their photo. */
async function showsPhoto(ctx: RouteContext, d: string, imageId: string): Promise<boolean> {
  const grant = await grantFor(ctx, d);
  if (grant instanceof Response || grant.tab !== null) return false;
  return (await roomOf(ctx.env, d).photo()) === imageId;
}

/** A person's photo (`?d=`) for whoever may open them, or a picture in a gallery the caller can see. */
async function read(ctx: RouteContext, personId: string, imageId: string): Promise<Response> {
  const id = ctx.url.searchParams.get('d');
  if (!isGalleryImageId(imageId)) return notFound();
  const allowed =
    (id !== null && (await showsPhoto(ctx, id, imageId))) ||
    (await mayUsePhoto(ctx, personId, imageId, null));
  if (!allowed) return notFound();
  const media = mediaClient(ctx.env);
  if (!media) return unavailable();
  const found = await media.bytes(imageId, id);
  if (!found?.body) return notFound();
  return new Response(found.body, {
    headers: {
      ...CORS_HEADERS,
      'Content-Type': found.contentType,
      'Cache-Control': 'private, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
      ...Object.fromEntries(Object.entries(notPictureHeaders(found.contentType))),
    },
  });
}

function answerOf(answer: GalleryAnswer): Response {
  if (answer.unavailable) return unavailable();
  if (answer.notFound) return notFound();
  return json(answer.body, { status: answer.status });
}

/** The Explorer's Image Gallery: the caller's own, or a team's (`?team=`). */
async function gallery(ctx: RouteContext, personId: string): Promise<Response> {
  const { request, segments, url } = ctx;
  const media = mediaClient(ctx.env);
  if (!media) return unavailable();
  const caller = {
    person: personId,
    own: personId,
    team: url.searchParams.get('team'),
    space: ownSpaceOf(ctx.teams),
    teams: teamsOf(ctx, personId),
  };
  const [, , imageId] = segments;
  if (request.method === 'DELETE' && imageId)
    return answerOf(await galleryDeleteAnswer({ media, caller, imageId }));
  if (imageId === 'usage') {
    const client = clientFor(ctx);
    const index = () =>
      client instanceof Response
        ? null
        : async (ids: string[]) => (await client.lookupItems(ids)).items;
    return answerOf(await galleryUsageAnswer({ media, caller, index, everyItem: true }));
  }
  return answerOf(await galleryListAnswer({ media, caller, pickerItem: null }));
}

export async function handleImages(ctx: RouteContext): Promise<Response> {
  const { request, segments, personId } = ctx;
  if (!personId) return signInRequired();
  const { method } = request;
  const [, , imageId] = segments;
  if (segments.length > 3) return notFound();
  if (method === 'POST') return imageId ? notFound() : upload(ctx, personId);
  if (method === 'DELETE') return imageId ? gallery(ctx, personId) : notFound();
  if (method !== 'GET') return notFound();
  return imageId && imageId !== 'usage' ? read(ctx, personId, imageId) : gallery(ctx, personId);
}
