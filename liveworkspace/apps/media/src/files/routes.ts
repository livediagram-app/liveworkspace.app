// A file's addresses (liveworkspace/docs/specs/006-media/files.md "The API"), for browsers, under the previews every app's
// router already forwards:
//
//   PUT  /api/previews/files/:id?name=&teamId=&folderId=  a file, its body streamed; answers its item
//   PUT  /api/previews/files/:id/thumb?width=…            its thumbnail, and what the browser measured of it
//   POST /api/previews/files/:id/ticket                   an address the browser can read it at
//   GET  /api/previews/files/:id/content?t=               its bytes, whole or a range, the reader checked each time

import {
  cleanFileName,
  contentDisposition,
  FILE_BYTES_MAX,
  FILE_ID,
  FILE_THUMB_BYTES_MAX,
  FILES_API_PATH,
  isInlineType,
  readFileMeta,
  SNIFF_BYTES,
  sniffFile,
  type FileMeta,
} from '@liveworkspace/files';
import { readCappedBody } from '@liveworkspace/api-kit/request-body';
import { sniffImageType, teamGalleryOwner } from '@liveworkspace/media';
import { parsePositiveCap, type Env } from '../env';
import { badRequest, json, notFound, unavailable } from '../http';
import { stripImageMetadata } from '../image-strip';
import { ownerTotals } from '../images';
import { stripJpegMetadata } from '../jpeg-strip';
import { galleryNamed, type Gallery } from '../own-space/gallery';
import { ownLimits } from '../tier';
import { parseRange } from '../walkthroughs';
import { askFile, askItem, askPlace, askRead, tellFile, type FileRead } from './index-door';
import {
  dropTry,
  fileRow,
  markKept,
  claimStored,
  markStored,
  noteFile,
  reserve,
  summaryOf,
  thumbKey,
  type FileRow,
} from './store';
import { readTicket, signTicket } from './ticket';

const refused = (status: number, body: Record<string, unknown>) => json(body, { status });
const tooLarge = (size: number) =>
  refused(413, {
    error: 'file_too_large',
    limitBytes: FILE_BYTES_MAX,
    limit: FILE_BYTES_MAX,
    current: size,
  });

/** Everything under the files' path. `path` is what follows it. */
export async function handleFiles(
  request: Request,
  env: Env,
  url: URL,
  path: string,
): Promise<Response> {
  if (!env.MEDIA) return unavailable();
  const [id, door, more] = path.split('/').filter(Boolean);
  if (!id || !FILE_ID.test(id) || more !== undefined) return notFound();
  const method = request.method;
  if (door === undefined && method === 'PUT') return upload(request, env, env.MEDIA, url, id);
  if (door === 'thumb' && method === 'PUT') return thumb(request, env, env.MEDIA, url, id);
  if (door === 'ticket' && method === 'POST') return ticket(request, env, id);
  if (door === 'content' && (method === 'GET' || method === 'HEAD'))
    return content(request, env, env.MEDIA, url, id);
  return notFound();
}

const metaFrom = (params: URLSearchParams): FileMeta => {
  const number = (name: string) => {
    const value = params.get(name);
    return value === null ? undefined : Number(value);
  };
  return readFileMeta({
    width: number('width'),
    height: number('height'),
    durationMs: number('durationMs'),
    pages: number('pages'),
  });
};

// ---------- Uploading ------------------------------------------------------------------------------------------------

// The space's File Storage, as an upload there meets it. A space still kept under its person's own name has their tier.
async function storageOf(env: Env, gallery: Gallery) {
  const named = gallery.old && !gallery.converted ? gallery.old : gallery.space;
  const limits = await ownLimits(env, named);
  return {
    max: limits ? limits.imageStorageBytes : parsePositiveCap(env.IMAGE_MAX_BYTES_PER_OWNER),
    owner: limits?.storageOwner ?? null,
  };
}

async function noRoom(env: Env, gallery: Gallery, max: number | null, owner: string | null) {
  const { bytes } = await ownerTotals(env, gallery);
  return refused(403, {
    error: 'gallery_full',
    reason: 'bytes',
    limit: max,
    current: bytes,
    ...(owner ? { owner } : {}),
  });
}

async function upload(
  request: Request,
  env: Env,
  bucket: R2Bucket,
  url: URL,
  id: string,
): Promise<Response> {
  // Cheapest refusals first, and none of them reads the body.
  const header = request.headers.get('Content-Length');
  const size = header === null ? Number.NaN : Number(header);
  if (!Number.isSafeInteger(size) || size < 0) return refused(411, { error: 'missing_length' });
  if (size > FILE_BYTES_MAX) return tooLarge(size);
  const params = url.searchParams;
  const placed = await askPlace(env, request, {
    teamId: params.get('teamId'),
    folderId: params.get('folderId'),
  });
  if (placed instanceof Response) return placed;
  const there = await fileRow(env, id);
  if (there && there.uploader !== placed.personId)
    return refused(409, { error: 'upload_conflict' });
  // Every byte came the last time, and only the answer was lost: the item is made from what is here.
  if (there && there.state !== 'uploading') {
    if (there.byte_size !== size) return refused(409, { error: 'upload_conflict' });
    return (await claimStored(env, id))
      ? makeItem(env, there)
      : refused(409, { error: 'upload_conflict' });
  }
  const gallery = await galleryNamed(env, teamGalleryOwner(placed.space));
  const storage = await storageOf(env, gallery);
  const name = cleanFileName(params.get('name'));
  const key = await reserve(
    env,
    {
      id,
      uploader: placed.personId,
      byte_size: size,
      name,
      folder_id: placed.folderId,
      meta: metaFrom(params),
    },
    gallery,
    storage.max,
  );
  if (!key) {
    return (await fileRow(env, id))
      ? refused(409, { error: 'upload_conflict' })
      : noRoom(env, gallery, storage.max, storage.owner);
  }
  const received = await receive(bucket, key, request.body, size);
  if (received !== size) {
    await dropTry(env, id, key);
    console.warn('[files] upload broke off', { size, received });
    return refused(400, { error: 'upload_incomplete' });
  }
  const sniffed = await sniff(bucket, key, size, name);
  const marked = await markStored(env, id, key, { ...sniffed, size }, gallery, storage.max);
  if (marked !== 'stored') {
    await dropTry(env, id, key);
    // Sent again meanwhile, and the later one stands; or too slow to have kept its room, and others have it.
    return marked === 'full'
      ? noRoom(env, gallery, storage.max, storage.owner)
      : refused(409, { error: 'upload_conflict' });
  }
  const row = await fileRow(env, id);
  return row ? makeItem(env, row) : refused(409, { error: 'upload_conflict' });
}

/** The body straight into the bucket, never held here: how many bytes arrived, or -1 when it broke off. What the bucket
 *  says it has is what counts, never what was declared. */
async function receive(
  bucket: R2Bucket,
  key: string,
  body: ReadableStream | null,
  size: number,
): Promise<number> {
  try {
    await bucket.put(key, size === 0 || !body ? new Uint8Array(0) : body);
    return (await bucket.head(key))?.size ?? -1;
  } catch (error) {
    console.warn('[files] upload not stored', String(error));
    return -1;
  }
}

async function sniff(bucket: R2Bucket, key: string, size: number, name: string) {
  if (size === 0) return sniffFile(new Uint8Array(0), 0, name);
  const head = await bucket.get(key, { range: { offset: 0, length: Math.min(SNIFF_BYTES, size) } });
  return sniffFile(new Uint8Array((await head?.arrayBuffer()) ?? new ArrayBuffer(0)), size, name);
}

// The space a row's file is in, by the id the index knows it by.
const spaceOf = (row: FileRow): string => row.owner.slice(teamGalleryOwner('').length);

async function makeItem(env: Env, row: FileRow): Promise<Response> {
  const made = await askItem(env, {
    id: row.id,
    personId: row.uploader,
    space: spaceOf(row),
    folderId: row.folder_id,
    name: row.name,
    file: summaryOf(row),
  });
  // Not made: its bytes wait, for this upload to be tried again, or for the daily run to clear them.
  if (made instanceof Response) return made;
  await markKept(env, row.id);
  console.info('[files] stored', { group: row.file_group, size: row.byte_size });
  return json(made, { status: 201 });
}

// ---------- Its thumbnail --------------------------------------------------------------------------------------------

/** A small picture the uploader's browser drew of the file, for its card. Never the file, and never taken for it: it is
 *  sniffed, stripped and served as a picture alone. */
async function thumb(
  request: Request,
  env: Env,
  bucket: R2Bucket,
  url: URL,
  id: string,
): Promise<Response> {
  const asked = await askFile(env, request, id);
  if (asked instanceof Response) return asked;
  if (asked.file.level !== 'edit') return refused(403, { error: 'forbidden' });
  const row = await fileRow(env, id);
  if (!row || row.state === 'uploading') return notFound();
  const length = Number(request.headers.get('Content-Length') ?? '0');
  if (length > FILE_THUMB_BYTES_MAX) return refused(413, { error: 'file_too_large' });
  let drawn: { at: number; type: string } | undefined;
  if (request.body && length > 0) {
    const bytes = await readCappedBody(
      request.body as ReadableStream<Uint8Array>,
      FILE_THUMB_BYTES_MAX,
    ).catch(() => null);
    if (!bytes) return badRequest('invalid_body');
    const type = sniffImageType(bytes.subarray(0, 16));
    if (!type || type === 'image/gif') return refused(415, { error: 'unsupported_type' });
    const whole = bytes.slice().buffer;
    let clean: ArrayBuffer;
    try {
      clean = type === 'image/jpeg' ? stripJpegMetadata(whole) : stripImageMetadata(type, whole);
    } catch {
      return refused(415, { error: 'unsupported_type' });
    }
    await bucket.put(thumbKey(row.storage_key), clean);
    drawn = { at: Date.now(), type };
  }
  const noted = await noteFile(env, row, { meta: metaFrom(url.searchParams), thumb: drawn });
  const told = await tellFile(env, id, summaryOf(noted));
  if (told instanceof Response) return told;
  return json({ file: summaryOf(noted) });
}

/** A file's thumbnail, for its card: `GET /api/previews/items/:id`, once the index has said the caller may read it. */
export async function thumbnailOf(
  env: Env,
  id: string,
  cache: string,
  missing: () => Response,
): Promise<Response> {
  const row = await fileRow(env, id);
  const object =
    row?.thumb_at && row.thumb_type ? await env.MEDIA?.get(thumbKey(row.storage_key)) : null;
  if (!row?.thumb_type || !object) return missing();
  return new Response(object.body, {
    headers: {
      ...SAFE_HEADERS,
      'Content-Type': row.thumb_type,
      'Content-Length': String(object.size),
      'Cache-Control': cache,
    },
  });
}

// ---------- Reading --------------------------------------------------------------------------------------------------

async function ticket(request: Request, env: Env, id: string): Promise<Response> {
  const asked = await askFile(env, request, id);
  if (asked instanceof Response) return asked;
  if (!asked.pass) return notFound();
  const signed = await signTicket(env, id, asked.pass);
  if (!signed) return refused(503, { error: 'files_unavailable' });
  return json({
    url: `${FILES_API_PATH}/${id}/content?t=${signed.ticket}`,
    expiresAt: signed.expiresAt,
  });
}

// On every byte this service gives of a file: a browser never guesses another type for it, never runs anything in it, and
// no other site can put it in its page.
const SAFE_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Content-Security-Policy': "sandbox; default-src 'none'",
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Referrer-Policy': 'no-referrer',
};

// Who is reading: an address's ticket, or what the caller sends (a page's own fetch, the Drive sync, the data export).
// Asked of the index every time.
async function reader(
  request: Request,
  env: Env,
  url: URL,
  id: string,
): Promise<FileRead | Response> {
  const sent = url.searchParams.get('t');
  if (sent === null) {
    const asked = await askFile(env, request, id);
    return asked instanceof Response ? asked : asked.file;
  }
  const pass = await readTicket(env, id, sent);
  if (!pass) return refused(403, { error: 'address_expired' });
  const read = await askRead(env, id, pass);
  return read instanceof Response ? read : read.file;
}

async function content(
  request: Request,
  env: Env,
  bucket: R2Bucket,
  url: URL,
  id: string,
): Promise<Response> {
  const file = await reader(request, env, url, id);
  if (file instanceof Response) return file;
  const row = await fileRow(env, id);
  if (!row || row.state === 'uploading') return notFound();
  const size = row.byte_size;
  const shown = isInlineType(row.content_type) && url.searchParams.get('download') !== '1';
  const headers = new Headers({
    ...SAFE_HEADERS,
    'Content-Type': row.content_type,
    'Content-Disposition': contentDisposition(shown ? 'inline' : 'attachment', file.title),
    'Accept-Ranges': 'bytes',
    // Who may read it can change at any moment, so no copy is kept, by a browser or on the way to it.
    'Cache-Control': 'private, no-store',
  });
  const asked = parseRange(request.headers.get('Range'));
  if (asked && asked.offset >= size) {
    headers.set('Content-Range', `bytes */${size}`);
    return new Response(null, { status: 416, headers });
  }
  const range = asked && {
    offset: asked.offset,
    length: Math.min(asked.length ?? size, size - asked.offset),
  };
  headers.set('Content-Length', String(range ? range.length : size));
  if (range)
    headers.set(
      'Content-Range',
      `bytes ${range.offset}-${range.offset + range.length - 1}/${size}`,
    );
  const status = range ? 206 : 200;
  if (request.method === 'HEAD') return new Response(null, { status, headers });
  const object = await bucket.get(row.storage_key, range ? { range } : {});
  if (!object) {
    console.error('[files] bytes missing', { id });
    return notFound();
  }
  return new Response(object.body, { status, headers });
}
