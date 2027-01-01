// Diagrams kept in GitHub (docs/specs/027-repositories/github-diagrams.md): where this diagram stands and its three
// moves, and a person's own connections. A refusal is an answer, not an error: it says why nothing moved.
import {
  GITHUB_KEEP_ERRORS,
  type GithubAccountResponse,
  type GithubKeepError,
  type GithubKeepRefusal,
  type GithubKeepResponse,
  type GithubKeepView,
  type GithubLateResponse,
  type GithubStartResponse,
} from '@livediagram/api-schema';
import type { LateEditsBody } from '../late-edits';
import { API_BASE, apiFetch, apiHeaders, expectOk, expectOkOrNull, expectOkVoid } from './core';

export type GithubMove = 'unlock' | 'lock' | 'release';

/** Where a diagram stands, or null when no repository keeps it. */
export async function apiGithubKeep(
  ownerId: string,
  documentId: string,
): Promise<GithubKeepView | null> {
  const res = await apiFetch(`${API_BASE}/documents/${documentId}/github`, {
    headers: await apiHeaders(ownerId),
  });
  return (await expectOkOrNull<GithubKeepResponse>(res, 'load github'))?.github ?? null;
}

/** How long the unsaved edits may take to reach History before the person is offered them to copy. */
export const LATE_EDITS_TIMEOUT_MS = 15_000;

// Browsers cap what may outlive a page at 64 KB, for all of it together.
const LATE_EDITS_OUTLIVE_MAX = 30_000;

/** What was not saved when the diagram locked, for History. `refused`: the server said no, and asking again won't
 *  help. A lost answer throws. The generation this page last saw is left off: it is older by now, and nothing in the
 *  diagram is written. */
export async function apiGithubLate(
  ownerId: string,
  documentId: string,
  shareCode: string | null,
  edits: LateEditsBody,
): Promise<GithubLateResponse['kept'] | 'refused'> {
  const body = JSON.stringify(edits);
  const res = await apiFetch(
    `${API_BASE}/documents/${documentId}/github/late`,
    {
      method: 'POST',
      headers: await apiHeaders(ownerId, { body: true, share: shareCode }),
      body,
      // The page may be closed before the answer: a browser lets a small request outlive it.
      keepalive: body.length <= LATE_EDITS_OUTLIVE_MAX,
      signal: AbortSignal.timeout(LATE_EDITS_TIMEOUT_MS),
    },
    { fenced: false },
  );
  if (res.status >= 400 && res.status < 500 && res.status !== 401 && res.status !== 429)
    return 'refused';
  return (await expectOk<GithubLateResponse>(res, 'keep late edits')).kept;
}

export type GithubMoved =
  { ok: true; github: GithubKeepView | null } | ({ ok: false } & GithubKeepRefusal);

const isRefusal = (body: unknown): body is GithubKeepRefusal =>
  !!body &&
  GITHUB_KEEP_ERRORS.includes((body as { error?: GithubKeepError }).error as GithubKeepError);

export async function apiGithubMove(
  ownerId: string,
  documentId: string,
  move: GithubMove,
  title?: string,
): Promise<GithubMoved> {
  const res = await apiFetch(`${API_BASE}/documents/${documentId}/github/${move}`, {
    method: 'POST',
    headers: await apiHeaders(ownerId, { body: true }),
    body: JSON.stringify(title === undefined ? {} : { title }),
  });
  if (!res.ok) {
    const body: unknown = await res
      .clone()
      .json()
      .catch(() => null);
    if (isRefusal(body)) return { ...body, ok: false };
  }
  return { ok: true, github: (await expectOk<GithubKeepResponse>(res, 'move github')).github };
}

/** A person's connections, and whether they may connect from this diagram; null where this livediagram has no GitHub App
 *  (or they may not have any). */
export async function apiGithubAccount(
  ownerId: string,
  documentId: string | null,
): Promise<GithubAccountResponse | null> {
  const from = documentId ? `?document=${encodeURIComponent(documentId)}` : '';
  const res = await apiFetch(`${API_BASE}/github${from}`, { headers: await apiHeaders(ownerId) });
  return expectOkOrNull<GithubAccountResponse>(res, 'load github account');
}

/** Where to send the person: GitHub's sign-in, or its page for choosing repositories. The answer sets the cookie that
 *  ties the way back to this browser: the api is the page's own origin, so the browser keeps it. */
export async function apiGithubStart(
  ownerId: string,
  kind: 'connect' | 'sign-in',
  returnTo: string,
): Promise<string> {
  const res = await apiFetch(`${API_BASE}/github/${kind}`, {
    method: 'POST',
    headers: await apiHeaders(ownerId, { body: true }),
    body: JSON.stringify({ returnTo }),
  });
  return (await expectOk<GithubStartResponse>(res, 'start github')).url;
}

export async function apiGithubDisconnect(ownerId: string, installationId: number): Promise<void> {
  const res = await apiFetch(`${API_BASE}/github/connections/${installationId}`, {
    method: 'DELETE',
    headers: await apiHeaders(ownerId),
  });
  await expectOkVoid(res, 'disconnect github');
}
