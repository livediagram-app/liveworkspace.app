// Asking about one person, wherever their file is: the server, or this browser for someone kept Offline. Both answer the
// same requests with the same bodies, so nothing above this knows which it was.
import type { ActionDTO, PersonDTO, PersonSummary } from '@livemanage/api-schema';
import { writeFile, type PersonDetails, type PersonFile } from '@livemanage/people';
import { API_BASE, ApiError, apiFetch, apiHeaders, expectOk } from '../api/core';
import { askKept, isKeptHere, keepFile } from '../offline/kept';
import { whileItStays } from '@liveworkspace/workbench/lib/offline/item-moves';

export type Who = { id: string; name: string };
/** `body.error` is the API's own word for what was wrong. */
export type Refusal = { status: number; body: { error?: string; [key: string]: unknown } };
export type Answered<T> = { ok: true; body: T } | ({ ok: false } & Refusal);

export type AskAs = { who: Who; shareCode?: string | null; password?: string | null };

const pathOf = (id: string, path: string) =>
  `${API_BASE}/persons/${encodeURIComponent(id)}${path && `/${path}`}`;

async function answeredOf<T>(res: Response): Promise<Answered<T>> {
  const body: unknown = await res.json().catch(() => ({}));
  return res.ok
    ? { ok: true, body: body as T }
    : { ok: false, status: res.status, body: body as Refusal['body'] };
}

/** `path` is what follows the person's id: '', 'records', 'records/<id>'. A change waits while they move between this
 *  browser and the account, and is then made where they are (offline.md). */
export const askPerson = <T>(
  id: string,
  as: AskAs,
  method: string,
  path = '',
  body?: unknown,
): Promise<Answered<T>> =>
  method === 'GET'
    ? askWhereTheyAre(id, as, method, path, body)
    : whileItStays(id, () => askWhereTheyAre<T>(id, as, method, path, body));

async function askWhereTheyAre<T>(
  id: string,
  { who, shareCode, password }: AskAs,
  method: string,
  path: string,
  body: unknown,
): Promise<Answered<T>> {
  if (await isKeptHere(id)) {
    const answer = await askKept(id, { method, path: path ? path.split('/') : [], body }, who);
    return answer.status < 300
      ? { ok: true, body: answer.body as T }
      : { ok: false, status: answer.status, body: answer.body as Refusal['body'] };
  }
  const headers = new Headers(await apiHeaders(who.id, { body: body !== undefined }));
  if (shareCode) headers.set('X-Share-Code', shareCode);
  if (password) headers.set('X-Share-Password', password);
  const res = await apiFetch(pathOf(id, path), {
    method,
    headers,
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  return answeredOf<T>(res);
}

export type NewPersonAsk = {
  file: PersonFile;
  folderId?: string | null;
  teamId?: string | null;
};

/** Adds someone from a file, a starter's or one that was exported, and answers their id. */
export async function createPerson(who: Who, ask: NewPersonAsk, id?: string): Promise<string> {
  const res = await apiFetch(`${API_BASE}/persons`, {
    method: 'POST',
    headers: await apiHeaders(who.id, { body: true }),
    body: JSON.stringify({
      file: writeFile(ask.file),
      ...(id ? { id } : {}),
      ...(ask.folderId ? { folderId: ask.folderId } : {}),
      ...(ask.teamId ? { teamId: ask.teamId } : {}),
    }),
  });
  return (await expectOk<PersonDTO>(res, 'create person')).id;
}

/** The same, kept in this browser only. */
export async function createKept(who: Who, ask: NewPersonAsk, id: string): Promise<string> {
  await keepFile(ask.file, { id, ownerId: who.id, folderId: ask.folderId });
  return id;
}

export const changeDetails = (
  id: string,
  as: AskAs,
  change: { name?: string; details?: Partial<PersonDetails> },
) =>
  askPerson<{ version: number; name: string; details: PersonDetails }>(id, as, 'PATCH', '', change);

export async function listPeople(who: Who): Promise<PersonSummary[]> {
  const res = await apiFetch(`${API_BASE}/persons`, { headers: await apiHeaders(who.id) });
  if (!res.ok) throw new ApiError('load people', res.status, null);
  return ((await res.json()) as { persons: PersonSummary[] }).persons;
}

type SharedPerson = { id: string; name: string; level: PersonDTO['level'] };

/** Whose link it is. A link with a password is refused until it is given. */
export async function openLink({
  who,
  shareCode,
  password,
}: AskAs): Promise<Answered<SharedPerson>> {
  const headers = new Headers(await apiHeaders(who.id));
  if (password) headers.set('X-Share-Password', password);
  const res = await apiFetch(`${API_BASE}/share/${encodeURIComponent(shareCode ?? '')}`, {
    headers,
  });
  return answeredOf<SharedPerson>(res);
}

export async function listActions(
  who: Who,
  today: string,
): Promise<{ actions: ActionDTO[]; partial: boolean }> {
  const res = await apiFetch(`${API_BASE}/actions?status=all&today=${today}`, {
    headers: await apiHeaders(who.id),
  });
  return expectOk(res, 'load actions');
}
