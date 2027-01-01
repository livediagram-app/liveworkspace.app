// The Library's API (`/api/media/app/library/*`, liveworkspace/docs/specs/006-media/libraries.md "The API"): every
// route a POST whose body carries the actor the app vouches for. The service checks each action against that actor:
// a team's library is every member's to see, place from and save to, and its admins' alone to tidy; a person's own is
// their own space's, or theirs alone until that is converted (reader.ts).

import {
  LIBRARY_ITEMS_PER_SCOPE_MAX,
  LIBRARY_ITEM_BYTES_MAX,
  LIBRARY_LEGACY_APPS,
  LIBRARY_ITEM_ELEMENTS_MAX,
  LIBRARY_PREVIEW_BYTES_MAX,
  elementKinds,
  fitsKinds,
  isLibrarySide,
  libraryImageIds,
  normaliseLibraryFolder,
  normaliseLibraryTitle,
  parseLegacyItemId,
  parseLibraryActor,
  teamMediaOwner,
  withLibraryImageIds,
  type LibraryLegacyRef,
  type LibraryTeam,
  type MediaApp,
} from '@liveworkspace/media';
import { myWorkId } from '@liveworkspace/api-schema/my-work';
import type { Env } from '../env';
import { badRequest, json, notFound } from '../http';
import {
  isAccountOwner,
  legacyCopyRows,
  legacyFolderOf,
  legacyKey,
  readAppLegacy,
  readLegacy,
} from './legacy';
import { copyPictures } from './pictures';
import { answeredOwner, galleryNamed, isIn, seesIn } from '../own-space/gallery';
import { isOwnTo, mayTidy, readerOf, scopeOfGallery, sees, type Reader } from './reader';
import {
  copiedLegacy,
  deleteRows,
  getRow,
  getRowByLegacy,
  insertRows,
  listRows,
  markCopiedStatement,
  renameFolderRows,
  renameRow,
  rowElements,
  rowImages,
  rowToSummary,
  withoutFilePictures,
  type LibraryRow,
} from './store';

type Body = Record<string, unknown> & { reader: Reader };

const adminOnly = () => json({ error: 'admin_only' }, { status: 403 });
const libraryFull = () =>
  json({ error: 'library_full', limit: LIBRARY_ITEMS_PER_SCOPE_MAX }, { status: 409 });
const galleryFull = () => json({ error: 'gallery_full' }, { status: 403 });
const encoder = new TextEncoder();

export async function handleLibrary(
  env: Env,
  bucket: R2Bucket,
  app: MediaApp,
  route: string,
  raw: unknown,
): Promise<Response> {
  const actor = parseLibraryActor((raw as { actor?: unknown } | undefined)?.actor);
  if (!actor) return badRequest('invalid_body');
  const body = { ...(raw as Record<string, unknown>), reader: await readerOf(env, actor) } as Body;
  switch (route) {
    case 'list':
      return list(env, app, body);
    case 'save':
      return save(env, bucket, app, body);
    case 'place':
      return place(env, bucket, app, body);
    case 'rename':
      return rename(env, app, body);
    case 'rename-folder':
      return renameFolder(env, app, body);
    case 'delete':
      return remove(env, app, body);
  }
  return notFound();
}

async function list(env: Env, app: MediaApp, body: Body): Promise<Response> {
  const { reader } = body;
  const kinds = Array.isArray(body.kinds)
    ? new Set(body.kinds.filter((k): k is string => typeof k === 'string'))
    : null;
  const copied = await copiedLegacy(env, reader.owner);
  const [rows, legacy] = await Promise.all([
    listRows(env, reader),
    readLegacy(env, app, reader.owner, copied),
  ]);
  const all = [...rows.map((row) => rowToSummary(row, reader)), ...legacy.items];
  const items = kinds ? all.filter((item) => fitsKinds(item.kinds, kinds)) : all;
  const own = `${app}~`;
  return json({
    items,
    teams: reader.teams,
    hidden: all.length - items.length,
    legacy: {
      unavailable: legacy.unavailable,
      copied: [...copied].filter((k) => k.startsWith(own)).map((k) => k.slice(own.length)),
      writable: isAccountOwner(reader.owner),
    },
  });
}

// The Library a body names: the asker's own (`team` null), or a space's; one they aren't in is `missing`. Null when it
// names none.
function targetOf(body: Body): { team: LibraryTeam | null } | 'missing' | null {
  const { reader, scope, teamId } = body;
  if (scope === 'personal') return { team: null };
  if (scope !== 'team' || typeof teamId !== 'string' || teamId === '') return null;
  if (teamId === reader.ownSpace) return { team: null };
  const team = reader.teams.find((t) => t.id === teamId);
  return team ? { team } : 'missing';
}

async function save(env: Env, bucket: R2Bucket, app: MediaApp, body: Body): Promise<Response> {
  const { reader } = body;
  const target = targetOf(body);
  if (!target) return badRequest('invalid_scope');
  // A team the actor isn't in answers as missing.
  if (target === 'missing') return notFound();
  const into = target.team
    ? { scope: 'team' as const, scopeId: target.team.id }
    : scopeOfGallery(reader.own);
  const title = normaliseLibraryTitle(body.title);
  const folder = normaliseLibraryFolder(body.folder);
  if (!title) return badRequest('invalid_title');
  if (folder === null) return badRequest('invalid_folder');
  if (!isLibrarySide(body.width) || !isLibrarySide(body.height)) return badRequest('invalid_size');
  const raw = body.elements;
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > LIBRARY_ITEM_ELEMENTS_MAX) {
    return badRequest('invalid_elements');
  }
  let elements = withoutFilePictures(raw);
  if (encoder.encode(JSON.stringify(elements)).length > LIBRARY_ITEM_BYTES_MAX) {
    return json({ error: 'item_too_large', limitBytes: LIBRARY_ITEM_BYTES_MAX }, { status: 413 });
  }
  const preview =
    typeof body.preview === 'string' &&
    encoder.encode(body.preview).length <= LIBRARY_PREVIEW_BYTES_MAX
      ? body.preview
      : null;
  // Saved to a team: the saver's own pictures are copied into the team's gallery, and the item names the copies.
  if (target.team) {
    const payer = teamMediaOwner(target.team.id);
    const copied = await copyPictures(
      env,
      bucket,
      app,
      libraryImageIds(elements),
      (row) => seesIn(reader.own, row),
      await galleryNamed(env, payer),
      payer,
    );
    if ('full' in copied) return galleryFull();
    elements = withLibraryImageIds(elements, copied.copies);
  }
  const row = {
    id: crypto.randomUUID(),
    scope: into.scope,
    scope_id: into.scopeId,
    private_to: null,
    folder,
    title,
    width: body.width,
    height: body.height,
    kinds: JSON.stringify(elementKinds(elements)),
    elements: JSON.stringify(elements),
    images: JSON.stringify(libraryImageIds(elements)),
    preview,
    app,
    created_by: reader.owner,
    legacy_ref: null,
  };
  if (!(await insertRows(env, [row]))) return libraryFull();
  console.info('[library] saved', { app, scope: into.scope, elements: elements.length });
  const stored = await getRow(env, row.id);
  return json({ item: rowToSummary(stored!, reader) }, { status: 201 });
}

// A shape library read in place, from its app's door: null when it is gone, or the door failed.
async function readLegacyLibrary(
  env: Env,
  owner: string,
  ref: Pick<LibraryLegacyRef, 'app' | 'libraryId'>,
) {
  if (!isAccountOwner(owner)) return null;
  const libraries = await readAppLegacy(env, ref.app, owner);
  return libraries?.find((l) => l.id === ref.libraryId) ?? null;
}

async function place(env: Env, bucket: R2Bucket, app: MediaApp, body: Body): Promise<Response> {
  const { reader } = body;
  const id = typeof body.id === 'string' ? body.id : '';
  const ref = parseLegacyItemId(id);
  if (ref) {
    const library = await readLegacyLibrary(env, reader.owner, ref);
    const item = library?.items.find((i) => i.id === ref.itemId);
    if (!item) return notFound();
    const elements = Array.isArray(item.elements) ? withoutFilePictures(item.elements) : [];
    return json({ elements, width: item.width, height: item.height });
  }
  const row = await getRow(env, id);
  if (!row || !sees(reader, row)) return notFound();
  let elements = rowElements(row);
  // Placed from a team: its pictures are copied into the placer's gallery, so the canvas serves them by its own rule.
  if (!isOwnTo(reader, row)) {
    const from = await galleryNamed(env, teamMediaOwner(row.scope_id));
    const copied = await copyPictures(
      env,
      bucket,
      app,
      rowImages(row),
      // One a single person sees there goes only with what that person saved: naming its id brings it to nobody.
      (image) => isIn(from, image) && [from.space, row.created_by].includes(answeredOwner(image)),
      reader.own,
      reader.owner,
    );
    if ('full' in copied) return galleryFull();
    elements = withLibraryImageIds(elements, copied.copies);
  }
  return json({ elements, width: row.width, height: row.height });
}

// The item an id names for a tidy: a stored row, or a shape library's item copied into the Library first (the first
// write copies the whole library). Null when there is none the actor can see.
async function tidyTarget(env: Env, body: Body): Promise<LibraryRow | null | 'full'> {
  const { reader } = body;
  const id = typeof body.id === 'string' ? body.id : '';
  const ref = parseLegacyItemId(id);
  if (!ref) {
    const row = await getRow(env, id);
    return row && sees(reader, row) ? row : null;
  }
  const legacyRef = `${ref.app}~${ref.libraryId}~${ref.itemId}`;
  const copied = await getRowByLegacy(env, reader, legacyRef);
  if (copied) return copied;
  // Copied already and this item since deleted (a delete sent again): gone, never a reason to copy the library twice.
  if ((await copiedLegacy(env, reader.owner)).has(legacyKey(ref.app, ref.libraryId))) return null;
  const library = await readLegacyLibrary(env, reader.owner, ref);
  if (!library) return null;
  const done = await copyLegacy(env, reader, ref.app, library);
  if (!done) return 'full';
  return getRowByLegacy(env, reader, legacyRef);
}

async function copyLegacy(
  env: Env,
  { owner, own }: Reader,
  app: MediaApp,
  library: Parameters<typeof legacyCopyRows>[2],
): Promise<boolean> {
  const rows = legacyCopyRows(app, owner, library, scopeOfGallery(own));
  const last = rows.at(-1);
  if (!last) return true;
  const key = legacyKey(app, library.id);
  const ok = await insertRows(env, rows, [markCopiedStatement(env, owner, key, last.id)], key);
  if (ok)
    console.info('[library] copied a shape library on first write', { app, items: rows.length });
  // Another first write copied it at the same moment: that copy is the one.
  return ok || (await copiedLegacy(env, owner)).has(key);
}

async function rename(env: Env, app: MediaApp, body: Body): Promise<Response> {
  const title = normaliseLibraryTitle(body.title);
  if (!title) return badRequest('invalid_title');
  const row = await tidyTarget(env, body);
  if (row === 'full') return libraryFull();
  if (!row) return notFound();
  if (!mayTidy(body.reader, row)) return adminOnly();
  const renamed = await renameRow(env, row.id, title);
  // Deleted while it was being renamed.
  if (!renamed) return notFound();
  console.info('[library] renamed', { app, scope: row.scope });
  return json({ item: rowToSummary(renamed, body.reader) });
}

async function remove(env: Env, app: MediaApp, body: Body): Promise<Response> {
  const row = await tidyTarget(env, body);
  if (row === 'full') return libraryFull();
  if (!row) return notFound();
  if (!mayTidy(body.reader, row)) return adminOnly();
  await deleteRows(env, [row.id]);
  console.info('[library] deleted', { app, scope: row.scope });
  return json({ ok: true });
}

async function renameFolder(env: Env, app: MediaApp, body: Body): Promise<Response> {
  const { reader } = body;
  const target = targetOf(body);
  if (!target) return badRequest('invalid_scope');
  if (target === 'missing') return notFound();
  if (target.team && target.team.role !== 'admin') return adminOnly();
  const from = normaliseLibraryFolder(body.from);
  const to = normaliseLibraryFolder(body.to);
  if (from === null || to === null || to === '') return badRequest('invalid_folder');
  // A Personal folder may hold shape libraries read in place: each is copied in first, so the rename takes them too.
  if (!target.team && isAccountOwner(reader.owner)) {
    const copied = await copiedLegacy(env, reader.owner);
    for (const legacyApp of LIBRARY_LEGACY_APPS) {
      const libraries = await readAppLegacy(env, legacyApp, reader.owner);
      for (const library of libraries ?? []) {
        if (copied.has(legacyKey(legacyApp, library.id))) continue;
        if (legacyFolderOf(library.name) !== from) continue;
        if (!(await copyLegacy(env, reader, legacyApp, library))) return libraryFull();
      }
    }
  }
  const spaces = [myWorkId(reader.owner), ...(reader.ownSpace ? [reader.ownSpace] : [])];
  const of = target.team
    ? { everyones: target.team.id, mine: null }
    : {
        everyones: reader.ownAdmin ? reader.ownSpace : null,
        mine: { person: reader.owner, spaces },
      };
  const renamed = await renameFolderRows(env, of, from, to);
  // Nothing of theirs alone in it: the folder is their space's, for its admins.
  if (renamed === 0 && !target.team && !reader.ownAdmin) return adminOnly();
  const scope = target.team ? 'team' : 'personal';
  console.info('[library] renamed a folder', { app, scope, items: renamed });
  return json({ renamed });
}
