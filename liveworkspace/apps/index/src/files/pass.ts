// Who may read a file's bytes (liveworkspace/docs/specs/006-media/files.md "Reading"). A browser can't send a token with a
// picture or a film, so the media service gives it an address that names who it was made for. Every read of that address
// comes back here: the same rule as opening the item, asked again, so somebody taken out of a space, a link revoked and a
// file deleted all stop the next read, whatever address they still hold.

import { FILE_KIND } from '@liveworkspace/index-client';
import { joinedMyWork, loadItem, ownAccess } from '../access';
import { isMediaCaller, type Person } from '../auth';
import { isId } from '../codec';
import type { RouteContext } from '../context';
import type { Env } from '../env';
import { badRequest, json, notFound, readObject, unauthorized } from '../http';
import { ownSpaceRow } from '../own-spaces';
import { getItemRow, LIVE_LINK } from '../rows';
import { SIGN_IN_COLUMNS, SIGN_IN_JOIN, type SignInColumns } from '../share-sign-in';

/** What the media service keeps in an address: who it reads as, and, through a link, the link and what was asked at its
 *  door then. */
export type FilePass = { person: string | null; code: string | null; mark: string | null };
type FileRead = { id: string; title: string; updatedAt: number; level: string };

type DoorRow = { hash: string | null; public: number; site_id: string | null } & SignInColumns;

// A link's password and sign-in rule as they stand, as one short word: an address made behind them reads on while they
// are the same, and no longer once either changes.
async function markOf(row: DoorRow): Promise<string> {
  const text = JSON.stringify([
    row.hash,
    row.require_account,
    row.domains,
    row.public,
    row.site_id,
  ]);
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest).slice(0, 12), (b) =>
    b.toString(16).padStart(2, '0'),
  ).join('');
}

const doorOf = (env: Env, itemId: string, code: string): Promise<DoorRow | null> =>
  env.INDEX_DB.prepare(
    `SELECT sp.hash, sl.public, sl.site_id, ${SIGN_IN_COLUMNS} FROM share_links sl
     LEFT JOIN share_passwords sp ON sp.item_id = sl.item_id ${SIGN_IN_JOIN('sl')}
     WHERE sl.code = ? AND sl.item_id = ? AND ${LIVE_LINK('sl')}`,
  )
    .bind(code, itemId, Date.now())
    .first<DoorRow>();

/** `GET /items/:id/file`: the file as the caller may open it now, and the pass an address made for them holds. */
export async function readFilePass(ctx: RouteContext, id: string): Promise<Response> {
  const loaded = await loadItem(ctx.env, id, ctx.caller, 'view');
  if (loaded instanceof Response) return loaded;
  const { row, access } = loaded;
  if (row.kind !== FILE_KIND) return notFound();
  const read: FileRead = {
    id,
    title: row.title,
    updatedAt: row.updated_at,
    level: access.level,
  };
  const pass: FilePass = { person: ctx.caller.person?.id ?? null, code: access.code, mark: null };
  if (access.code) {
    const door = await doorOf(ctx.env, id, access.code);
    if (!door) return notFound();
    pass.mark = await markOf(door);
  }
  // A sync's or an export's own reads carry its key each time, and never an address.
  const service = ctx.caller.person?.drive || ctx.caller.person?.export;
  return json({ file: read, pass: service ? null : pass });
}

async function passReads(env: Env, id: string, pass: FilePass): Promise<FileRead | null> {
  const row = await getItemRow(env, id);
  if (!row || row.kind !== FILE_KIND) return null;
  const read = (level: string) => ({ id, title: row.title, updatedAt: row.updated_at, level });
  if (pass.code) {
    if (row.trashed_at !== null || row.archived_at !== null) return null;
    const door = await doorOf(env, id, pass.code);
    return door && (await markOf(door)) === pass.mark ? read('view') : null;
  }
  if (!pass.person) return null;
  // Their spaces as accounts has them now, never as they were when the address was made.
  const own = await ownSpaceRow(env, pass.person);
  const person: Person = {
    id: pass.person,
    kind: pass.person.startsWith('guest_') ? 'guest' : 'account',
    teams: [],
    ...(own ? { own: own.space_id } : {}),
  };
  const access = (await ownAccess(env, row, person)) ?? (await joinedMyWork(env, row, person));
  return access ? read(access.level) : null;
}

const word = (value: unknown, max = 200): string | null =>
  typeof value === 'string' && value.length > 0 && value.length <= max ? value : null;

/** `POST /internal/file-read {id, pass}`, with the media service's key: whether an address still reads its file. */
export async function handleFileRead(request: Request, env: Env): Promise<Response> {
  if (request.method !== 'POST') return notFound();
  if (!(await isMediaCaller(request, env))) return unauthorized();
  const body = await readObject(request);
  const asked = body?.pass as Partial<Record<keyof FilePass, unknown>> | undefined;
  if (!isId(body?.id) || !asked || typeof asked !== 'object') return badRequest();
  const pass = { person: word(asked.person), code: word(asked.code), mark: word(asked.mark) };
  const file = await passReads(env, body.id, pass);
  return file ? json({ file }) : notFound();
}
