// Project kits on the index (liveworkspace/docs/specs/004-index/kits.md, its blueprint): `POST /kits` starts a kit
// (or finishes one partly made) for a signed-in person: a folder of their own, an item from a template in each part's
// app through its template door, and every part connected to every other both ways (kit-connections.ts).
// `POST /kits/remove` deletes for good what a run made, and its folder when nothing else is in it.

import {
  KIT_LINK_KINDS,
  kitById,
  kitLinksAmong,
  kitOffered,
  kitPartTitle,
  kitPieces,
  readKitRemoveInput,
  readKitStartInput,
  type Kit,
  type KitPart,
  type KitRun,
} from '@liveworkspace/index-client';
import type { TemplateConnect } from '@liveworkspace/index-app';
import { isListedApp } from '@liveworkspace/sites';
import { callAppForJson, eachLimited } from './app-calls';
import type { Person } from './auth';
import { isId } from './codec';
import { APP_CALL_CONCURRENCY, KIT_CREATE_TIMEOUT_MS, KIT_RUN_RETRY_AFTER_S } from './config';
import { isDelegate } from './connections';
import type { PersonContext } from './context';
import { touchItem } from './drive';
import type { Env } from './env';
import { getFolderRow, type FolderRow } from './folders';
import { badRequest, forbidden, json, noContent, notFound, readObject } from './http';
import { reachesFolder } from './fresh-teams';
import { connectKitParts } from './kit-connections';
import { isInOwnSpace } from './my-work';
import { newFilePlace } from './new-file-place';
import { settleOwnSpace } from './own-spaces';
import { drainTombstonesSoon, purgeRows } from './purge';
import { getAppItemRow, type AppItemRow } from './access';

export async function handleKits(ctx: PersonContext): Promise<Response> {
  const { request, segments, person } = ctx;
  if (request.method !== 'POST') return notFound();
  // Agents make items through their own apps; a kit is a person's, by their own token.
  if (isDelegate(person)) return forbidden();
  // A guest cannot keep the folder, items and links a kit makes.
  if (person.kind === 'guest') return forbidden('sign_in_required');
  if (segments.length === 1) return startKit(ctx);
  if (segments.length === 2 && segments[1] === 'remove') return removeKit(ctx);
  return notFound();
}

// A run's folder, by the id an earlier answer gave: one the person made, in a space they are in.
async function ownFolder(env: Env, person: Person, id: string): Promise<FolderRow | null> {
  const row = await getFolderRow(env, id);
  if (!row) return null;
  if (isInOwnSpace(row, person)) return row;
  return row.owner_id === person.id && (await reachesFolder(env, person, row)) ? row : null;
}

// A new folder where the person's new files go, at the top, as POST /folders makes one.
async function newFolder(
  env: Env,
  person: Person,
  name: string,
  canAsk: boolean,
): Promise<FolderRow | Response> {
  const now = Date.now();
  const place = await newFilePlace(env, person, { unnamed: true, canAsk });
  if (place instanceof Response) return place;
  const row: FolderRow = {
    id: crypto.randomUUID(),
    name,
    parent_id: null,
    owner_id: place.ownerId,
    team_id: place.teamId,
    scope: place.scope,
    created_at: now,
    updated_at: now,
  };
  const db = env.INDEX_DB;
  await db.batch([
    db
      .prepare(
        `INSERT INTO folders (id, name, parent_id, owner_id, team_id, scope, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(row.id, row.name, null, row.owner_id, row.team_id, row.scope, now, now),
    settleOwnSpace(db, 'folders', [row.id]),
  ]);
  return row;
}

// An item that counts as a run's part: live, made by the person, in the run's folder, of the part's app.
const isOwnPart = (
  row: AppItemRow | null,
  person: Person,
  folderId: string,
  part: KitPart,
): row is AppItemRow =>
  !!row &&
  row.owner_id === person.id &&
  row.folder_id === folderId &&
  row.app === part.app &&
  row.trashed_at === null &&
  row.archived_at === null;

// A retry's parts already made, each checked; one that does not check is made again.
async function madeParts(
  env: Env,
  person: Person,
  kit: Kit,
  folderId: string,
  project: string,
  made: Record<string, string>,
): Promise<Map<string, AppItemRow>> {
  const out = new Map<string, AppItemRow>();
  await Promise.all(
    kit.parts.map(async (part) => {
      const id = made[part.slot];
      if (!id) return;
      const row = await getAppItemRow(env, id);
      if (isOwnPart(row, person, folderId, part)) out.set(part.slot, row);
    }),
  );
  await partsUnheard(env, person, kit, folderId, project, out);
  return out;
}

// The parts an earlier run made whose app answered too late, so the person's page never had their ids: a live item of
// theirs in the run's own folder, of the part's app, under the part's own name. Each is that part, not one to make
// again beside it.
async function partsUnheard(
  env: Env,
  person: Person,
  kit: Kit,
  folderId: string,
  project: string,
  out: Map<string, AppItemRow>,
): Promise<void> {
  const missing = kit.parts.filter((part) => !out.has(part.slot));
  if (missing.length === 0) return;
  const { results } = await env.INDEX_DB.prepare(
    `SELECT id, app, title FROM items WHERE folder_id = ? AND title IN (SELECT value FROM json_each(?))
     ORDER BY created_at LIMIT 50`,
  )
    .bind(folderId, JSON.stringify(missing.map((part) => kitPartTitle(project, part))))
    .all<{ id: string; app: string; title: string }>();
  const taken = new Set([...out.values()].map((row) => row.id));
  for (const part of missing) {
    for (const found of results) {
      if (taken.has(found.id) || found.app !== part.app) continue;
      if (found.title !== kitPartTitle(project, part)) continue;
      const row = await getAppItemRow(env, found.id);
      if (!isOwnPart(row, person, folderId, part)) continue;
      taken.add(row.id);
      out.set(part.slot, row);
      break;
    }
  }
}

// One part, through its app's template door: the item the app made, as the index now holds it, or null. `connect`
// names the made parts a Site shows (kits.md "Links between parts").
async function makePart(
  env: Env,
  person: Person,
  folderId: string,
  project: string,
  part: KitPart,
  connect: TemplateConnect[] = [],
): Promise<AppItemRow | null> {
  const res = await callAppForJson(
    env,
    part.app,
    '/items/from-template',
    {
      owner: person.id,
      folderId,
      name: kitPartTitle(project, part),
      template: part.template,
      ...(connect.length ? { connect } : {}),
    },
    KIT_CREATE_TIMEOUT_MS,
  );
  const id = res.ok ? res.body.id : undefined;
  const row = isId(id) ? await getAppItemRow(env, id) : null;
  if (isOwnPart(row, person, folderId, part)) return row;
  console.warn('[kits] part not made', {
    app: part.app,
    error: res.ok ? 'invalid_item' : res.error,
  });
  return null;
}

// Over KIT_RUN_LIMITER, per person (`key`): a kit run, a Retry counting as one, or a file made beside an item.
export async function overRunLimit(env: Env, key: string): Promise<Response | null> {
  if (!env.KIT_RUN_LIMITER) return null;
  const { success } = await env.KIT_RUN_LIMITER.limit({ key });
  if (success) return null;
  console.info('[kits] rate limited');
  return json(
    { error: 'rate_limited' },
    { status: 429, headers: { 'Retry-After': String(KIT_RUN_RETRY_AFTER_S) } },
  );
}

async function startKit(ctx: PersonContext): Promise<Response> {
  const { env, person } = ctx;
  const limited = await overRunLimit(env, `kit:${person.id}`);
  if (limited) return limited;
  const body = await readObject(ctx.request);
  const input = readKitStartInput(body);
  if (!input) return badRequest();
  // The kit as this environment offers it (kits.md "Held apps"), narrowed to the pieces chosen.
  const offered = kitOffered(kitById(input.kit), (app) =>
    isListedApp(app, 'elsewhere', env.ENVIRONMENT),
  );
  if (input.pieces?.some((slot) => !offered.parts.some((p) => p.slot === slot)))
    return badRequest('piece_unavailable');
  const kit: Kit = { ...offered, parts: kitPieces(offered, input.pieces) };
  const folder = input.folderId
    ? await ownFolder(env, person, input.folderId)
    : await newFolder(env, person, input.name, body?.ask === true);
  if (folder instanceof Response) return folder;
  if (!folder) return notFound('folder_not_found');
  touchItem(ctx.drive, folder);

  const made = input.folderId
    ? await madeParts(env, person, kit, folder.id, input.name, input.made ?? {})
    : new Map<string, AppItemRow>();
  const missing = kit.parts.filter((part) => !made.has(part.slot));
  // The parts that show no other first, at once; then each that does (a Site), told of the parts it shows that were
  // made, so it never links one that is not there (kits.md "Links between parts").
  const links = (part: KitPart) => kitLinksAmong(part, kit.parts);
  const plain = missing.filter((part) => links(part).length === 0);
  const linking = missing.filter((part) => links(part).length > 0);
  await eachLimited(plain, APP_CALL_CONCURRENCY, async (part) => {
    const row = await makePart(env, person, folder.id, input.name, part);
    if (row) made.set(part.slot, row);
  });
  await eachLimited(linking, APP_CALL_CONCURRENCY, async (part) => {
    const connect = links(part).flatMap((link): TemplateConnect[] => {
      const row = made.get(link.slot);
      return row
        ? [{ kind: link.kind, app: KIT_LINK_KINDS[link.kind], itemId: row.id, name: row.title }]
        : [];
    });
    const row = await makePart(env, person, folder.id, input.name, part, connect);
    if (row) made.set(part.slot, row);
  });
  const rows = kit.parts.flatMap((part) => made.get(part.slot) ?? []);
  const connections =
    rows.length > 1
      ? await connectKitParts(env, person.id, rows, input.level)
      : { made: 0, failed: 0 };
  const run: KitRun = {
    folderId: folder.id,
    parts: kit.parts.map((part) => ({
      slot: part.slot,
      app: part.app,
      itemId: made.get(part.slot)?.id ?? null,
    })),
    connections,
    complete: rows.length === kit.parts.length && connections.failed === 0,
  };
  console.info('[kits] run', {
    kit: kit.id,
    retry: input.folderId !== undefined,
    parts: rows.length,
    of: kit.parts.length,
    connections: connections.made,
    failed: connections.failed,
  });
  return json(run);
}

async function removeKit(ctx: PersonContext): Promise<Response> {
  const { env, person } = ctx;
  const input = readKitRemoveInput(await readObject(ctx.request));
  if (!input) return badRequest();
  const folder = await ownFolder(env, person, input.folderId);
  if (!folder) return notFound('folder_not_found');
  // Only the person's own items in the run's folder; anything else named is left alone.
  const rows = (
    await Promise.all(Object.values(input.made).map((id) => getAppItemRow(env, id)))
  ).filter(
    (row): row is AppItemRow => !!row && row.owner_id === person.id && row.folder_id === folder.id,
  );
  if (rows.length > 0) {
    await purgeRows(
      env,
      rows.map((row) => ({ id: row.id, app: row.app })),
      Date.now(),
      { actorId: person.id },
    );
    ctx.waitUntil(
      drainTombstonesSoon(
        env,
        rows.map((row) => row.id),
      ),
    );
  }
  // The folder goes too, once nothing else is in it.
  await env.INDEX_DB.prepare(
    `DELETE FROM folders WHERE id = ?1
       AND NOT EXISTS (SELECT 1 FROM items WHERE folder_id = ?1)
       AND NOT EXISTS (SELECT 1 FROM folders WHERE parent_id = ?1)`,
  )
    .bind(folder.id)
    .run();
  touchItem(ctx.drive, folder);
  console.info('[kits] removed', { items: rows.length });
  return noContent();
}
