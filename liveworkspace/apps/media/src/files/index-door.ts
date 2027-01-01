// What the files ask of the index (liveworkspace/docs/specs/006-media/files.md "The two services"), through the INDEX
// binding: as the caller, with what they sent; and as this service, with the key the two share.

import {
  INDEX_API_URL,
  INDEX_APP_HEADER,
  INDEX_DRIVE_TEAM_HEADER,
  INDEX_FILES_HEADER,
  INDEX_PERSON_HEADER,
  INDEX_TEAMS_HEADER,
  SHARE_CODE_HEADER,
  SHARE_PASSWORD_HEADER,
  type Item,
} from '@liveworkspace/index-client';
import type { FileSummary } from '@liveworkspace/files';
import { namedVisitorHeaders, visitorIpOf } from '@liveworkspace/api-kit/client-ip';
import { withoutTrailingSlashes } from '@liveworkspace/api-schema/url-slashes';
import type { Env } from '../env';
import { json } from '../http';

const TIMEOUT_MS = 10_000;

export type FileRead = { id: string; title: string; updatedAt: number; level: string };
export type FilePass = { person: string | null; code: string | null; mark: string | null };
export type PlaceAsked = { personId: string; space: string; folderId: string | null };

// What says who is asking: a person's token, a link's code and password, or a service acting for someone (the Google Drive
// sync and the data export, whose keys are the index's to check).
const CALLER_HEADERS = [
  'Authorization',
  SHARE_CODE_HEADER,
  SHARE_PASSWORD_HEADER,
  INDEX_APP_HEADER,
  INDEX_PERSON_HEADER,
  INDEX_TEAMS_HEADER,
  INDEX_DRIVE_TEAM_HEADER,
];

const unavailable = () => json({ error: 'files_unavailable' }, { status: 503 });

async function send(env: Env, path: string, init: RequestInit): Promise<Response> {
  const url = `${withoutTrailingSlashes(env.INDEX_URL || INDEX_API_URL)}${path}`;
  const bounded = { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) };
  try {
    return await (env.INDEX ? env.INDEX.fetch(url, bounded) : fetch(url, bounded));
  } catch (error) {
    console.warn('[files] index unreachable', String(error));
    return unavailable();
  }
}

// Its answer, or the refusal to pass on: the index's own word and wait, and nothing else of it.
async function answerOf<T>(res: Response): Promise<T | Response> {
  const body = (await res.json().catch(() => null)) as T | { error?: unknown } | null;
  if (res.ok) return body === null ? unavailable() : (body as T);
  if (res.status >= 500) return unavailable();
  const headers = new Headers();
  const wait = res.headers.get('Retry-After');
  if (wait) headers.set('Retry-After', wait);
  return json(body ?? { error: 'not_found' }, { status: res.status, headers });
}

function asCaller(env: Env, request: Request): Headers {
  const headers = new Headers(namedVisitorHeaders(visitorIpOf(request), env.INDEX_KEY_MEDIA));
  for (const name of CALLER_HEADERS) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  headers.set(INDEX_FILES_HEADER, '1');
  return headers;
}

/** Whether the caller may put a file there, and whose storage it counts against. */
export async function askPlace(
  env: Env,
  request: Request,
  place: { teamId?: string | null; folderId?: string | null },
): Promise<PlaceAsked | Response> {
  const headers = asCaller(env, request);
  headers.set('Content-Type', 'application/json');
  return answerOf<PlaceAsked>(
    await send(env, '/files/place', { method: 'POST', headers, body: JSON.stringify(place) }),
  );
}

/** The file as the caller may open it, and what an address made for them holds. */
export async function askFile(
  env: Env,
  request: Request,
  id: string,
): Promise<{ file: FileRead; pass: FilePass | null } | Response> {
  return answerOf(
    await send(env, `/items/${encodeURIComponent(id)}/file`, { headers: asCaller(env, request) }),
  );
}

async function asService<T>(env: Env, path: string, body: unknown): Promise<T | Response> {
  const key = env.INDEX_KEY_MEDIA?.trim();
  if (!key) return unavailable();
  return answerOf<T>(
    await send(env, path, {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
  );
}

/** Whether an address still reads its file, asked at every read. */
export const askRead = (env: Env, id: string, pass: FilePass) =>
  asService<{ file: FileRead }>(env, '/internal/file-read', { id, pass });

/** The item of a file whose every byte is here. */
export const askItem = (
  env: Env,
  file: {
    id: string;
    personId: string;
    space: string;
    folderId: string | null;
    name: string;
    file: FileSummary;
  },
) => asService<{ item: Item; renamed: boolean }>(env, '/internal/files', file);

/** What was learnt of a file since its item was made. */
export const tellFile = (env: Env, id: string, file: FileSummary) =>
  asService<{ ok: true }>(env, `/internal/files/${encodeURIComponent(id)}`, { file });
