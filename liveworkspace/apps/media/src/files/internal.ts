// The index's two calls about a file's bytes (liveworkspace/docs/specs/006-media/files.md "The two services"), with the key
// the two share: `POST /internal/files/:id/copy-to/:to`, before a copied item is made, and `DELETE /internal/files/:id`,
// once an item is purged. Each may be made again and comes to the same.

import { cleanFileName } from '@liveworkspace/files';
import { INDEX_ID_MAX } from '@liveworkspace/index-client';
import { teamGalleryOwner } from '@liveworkspace/media';
import { parsePositiveCap, type Env } from '../env';
import { badRequest, json, notFound, ok, unauthorized, unavailable } from '../http';
import { ownerTotals } from '../images';
import { galleryNamed } from '../own-space/gallery';
import { isIndexKey } from '../picture-moves/run';
import { ownLimits } from '../tier';
import {
  dropFiles,
  dropTry,
  fileRow,
  markStored,
  noteFile,
  readMeta,
  reserve,
  thumbKey,
} from './store';

export const INTERNAL_FILES_PATH = '/internal/files';

const ID = new RegExp(`^[A-Za-z0-9_-]{1,${INDEX_ID_MAX}}$`);
const isId = (value: unknown): value is string => typeof value === 'string' && ID.test(value);

export async function handleInternalFiles(
  request: Request,
  env: Env,
  path: string,
  readJson: (request: Request) => Promise<unknown>,
): Promise<Response> {
  if (!(await isIndexKey(request, env))) return unauthorized();
  if (!env.MEDIA) return unavailable();
  const [id, door, to, more] = path.split('/').filter(Boolean);
  if (!isId(id)) return notFound();
  if (request.method === 'DELETE' && door === undefined) {
    const gone = await dropFiles(env, [id]);
    console.info('[files] purged', { gone });
    return ok();
  }
  if (request.method === 'POST' && door === 'copy-to' && isId(to) && more === undefined)
    return copy(env, env.MEDIA, id, to, await readJson(request));
  return notFound();
}

async function copy(
  env: Env,
  bucket: R2Bucket,
  from: string,
  to: string,
  body: unknown,
): Promise<Response> {
  const { space, uploader, name } = (body ?? {}) as Record<string, unknown>;
  if (!isId(space) || !isId(uploader)) return badRequest('invalid_body');
  const row = await fileRow(env, from);
  if (!row || row.state === 'uploading') return notFound();
  const gallery = await galleryNamed(env, teamGalleryOwner(space));
  const named = gallery.old && !gallery.converted ? gallery.old : gallery.space;
  const limits = await ownLimits(env, named);
  const max = limits ? limits.imageStorageBytes : parsePositiveCap(env.IMAGE_MAX_BYTES_PER_OWNER);
  const key = await reserve(
    env,
    {
      id: to,
      uploader,
      byte_size: row.byte_size,
      name: cleanFileName(name),
      folder_id: null,
      meta: readMeta(row),
    },
    gallery,
    max,
  );
  if (!key) {
    return json(
      {
        error: 'gallery_full',
        reason: 'bytes',
        limit: max,
        current: (await ownerTotals(env, gallery)).bytes,
        ...(limits?.storageOwner ? { owner: limits.storageOwner } : {}),
      },
      { status: 403 },
    );
  }
  try {
    const source = await bucket.get(row.storage_key);
    if (!source) throw new Error('no bytes');
    // Straight from the bucket into it, never held here.
    await bucket.put(key, source.body);
    const drawn = row.thumb_at ? await bucket.get(thumbKey(row.storage_key)) : null;
    if (drawn) await bucket.put(thumbKey(key), drawn.body);
    const stored = await markStored(
      env,
      to,
      key,
      { contentType: row.content_type, group: row.file_group, size: row.byte_size },
      gallery,
      max,
    );
    const made = stored === 'stored' ? await fileRow(env, to) : null;
    if (!made) throw new Error('not stored');
    if (drawn && row.thumb_at && row.thumb_type)
      await noteFile(env, made, { meta: {}, thumb: { at: row.thumb_at, type: row.thumb_type } });
  } catch (error) {
    await dropTry(env, to, key);
    console.error('[files] copy failed', error);
    return json({ error: 'copy_failed' }, { status: 502 });
  }
  return ok();
}
