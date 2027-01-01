// Who the Explorer asks the index as (liveworkspace/docs/specs/010-site/site.md "The Explorer"): the token accounts hands this
// site for its session's account, or for the browser's guest (GET /api/auth/workspace-token, same origin). One
// request per page load, then one a minute before each runs out; callers waiting meanwhile share it.
//
// On an app's own address (page-app.ts) the page is that app's, so it asks as the app does: the account the app's
// session names, else the app's guest token (its handoff when it has none), both of which the index accepts.

import type { AppName } from '@liveworkspace/sites';
import { ACCOUNT_ROUTE } from '@liveworkspace/sites/workspace-proxy';
import { appAccountAnswer, appGuestTokens, APP_TOKEN_TIMEOUT_MS } from './app-session';
import { askAppGuest, explorerOpening } from './ask-app-guest';
import { pageApp } from './page-app';
import { ownSpaceOfToken, teamsOfToken } from '@liveworkspace/index-client/browser';
import { forgetSpaces, sayTokenOwnSpace } from '@liveworkspace/ui/own-space';

export type WorkspaceIdentity = {
  token: string;
  kind: 'account' | 'guest';
  // `user_…` or `guest_…`.
  sub: string;
  expiresAt: number;
};

export const WORKSPACE_TOKEN_URL = '/api/auth/workspace-token';
// Asked for again this long before it runs out.
const RENEW_BEFORE_MS = 60_000;

let current: WorkspaceIdentity | null = null;
let pending: Promise<WorkspaceIdentity | null> | null = null;
// Moved each time what was asked is no longer good enough (a team made since): an older ask still on its way is then
// never kept.
let turn = 0;
// Whose token last named the page's own space.
let said: string | null = null;

async function appIdentity(app: AppName): Promise<WorkspaceIdentity | null> {
  const { account, reached } = await appAccountAnswer();
  // The app gave no answer in time: not a guest, so no guest handoff; the Explorer says it couldn't reach the account.
  if (!reached) return null;
  if (account) {
    return {
      token: account.token,
      kind: 'account',
      sub: account.sub || subOf(account.token),
      expiresAt: account.expiresAt,
    };
  }
  // Waits for good while the page leaves for the app's guest handoff, which comes back here.
  const guest = await appGuestTokens(app).ensureGuestToken();
  return guest
    ? { token: guest.token, kind: 'guest', sub: guest.id, expiresAt: guest.expiresAt }
    : null;
}

/** A JWT's claims, read without checking them (the index checks the token on every request). The payload is UTF-8
 *  JSON: `atob` alone hands back one character per byte, which garbles a team named `Équipe` into `Ã‰quipe`. */
export function claimsOf(token: string | null | undefined): Record<string, unknown> {
  const part = token?.split('.')[1];
  if (!part) return {};
  const binary = atob(part.replace(/-/g, '+').replace(/_/g, '/'));
  const claims: unknown = JSON.parse(
    new TextDecoder().decode(Uint8Array.from(binary, (c) => c.charCodeAt(0))),
  );
  return claims && typeof claims === 'object' ? (claims as Record<string, unknown>) : {};
}

/** A token's `sub`, read without checking it (the index checks it on every request). */
function subOf(token: string): string {
  try {
    const claims = claimsOf(token);
    return typeof claims.sub === 'string' ? claims.sub : '';
  } catch {
    return '';
  }
}

// The page has settled who it is for: only its first ask may leave for an app (ask-app-guest.ts), never a later renewal.
let settled = false;

async function fetchIdentity(): Promise<WorkspaceIdentity | null> {
  const app = pageApp();
  if (app) return appIdentity(app);
  const opening = settled ? null : explorerOpening();
  if (opening?.leaving) return new Promise(() => {});
  if (opening?.ask) {
    const answer = await askWorkspaceToken(`${WORKSPACE_TOKEN_URL}?known=1`);
    // Nobody liveworkspace.app knows: the app it was opened from may. Waits for good while the page leaves.
    if (answer === 'nobody' && askAppGuest(opening.ask)) return new Promise(() => {});
    if (answer !== 'nobody') {
      settled = answer !== null;
      return answer;
    }
  }
  const answer = await askWorkspaceToken(WORKSPACE_TOKEN_URL);
  settled = answer !== null;
  return answer === 'nobody' ? null : answer;
}

function askWorkspaceToken(url: string): Promise<WorkspaceIdentity | 'nobody' | null> {
  return fetch(url, {
    credentials: 'same-origin',
    cache: 'no-store',
    // Given up on as the app's own token answer is (a stalled fetch never holds the Explorer on its placeholders).
    signal: AbortSignal.timeout(APP_TOKEN_TIMEOUT_MS),
  })
    .then(async (res) => {
      if (!res.ok) return null;
      const body = (await res.json()) as Partial<WorkspaceIdentity> & { guest?: null };
      if (body.guest === null) return 'nobody';
      if (typeof body.token !== 'string' || typeof body.sub !== 'string') return null;
      return {
        token: body.token,
        kind: body.kind === 'account' ? 'account' : 'guest',
        sub: body.sub,
        expiresAt: typeof body.expiresAt === 'number' ? body.expiresAt : Date.now() + 5 * 60_000,
      } satisfies WorkspaceIdentity;
    })
    .catch(() => null);
}

/** The person's identity, fresh enough to use; null when accounts can't answer. */
export function workspaceIdentity(now = Date.now()): Promise<WorkspaceIdentity | null> {
  if (current && current.expiresAt - RENEW_BEFORE_MS > now) return Promise.resolve(current);
  if (pending) return pending;
  const mine = turn;
  pending = fetchIdentity().then((identity) => {
    if (mine !== turn) return pending ?? current ?? identity;
    pending = null;
    if (identity) {
      // Somebody else here than before: what the page said of the last one's spaces goes.
      if (said !== identity.sub) forgetSpaces();
      said = identity.sub;
      // Their own space's name, everywhere the page says it (liveworkspace/docs/specs/003-accounts/own-space.md).
      sayTokenOwnSpace(ownSpaceOfToken(identity.token));
      current = identity;
    }
    return identity;
  });
  return pending;
}

/** The bearer for the index and the apps' APIs. */
export async function workspaceToken(): Promise<string | null> {
  return (await workspaceIdentity())?.token ?? null;
}

const ACCOUNT_PATH = ACCOUNT_ROUTE.target;

/** `fetch` for liveworkspace's account API (`/api/account/…`). On liveworkspace.app, as it is: the session's cookie
 *  answers it. On an app's address, the app's router forwards it from `/api/workspace/account/…`, and the person is
 *  named by this page's token (the accounts Worker's bearer door), since liveworkspace's cookie never reaches there. */
export const accountFetch: typeof fetch = async (input, init) => {
  const path = typeof input === 'string' ? input : null;
  if (!pageApp() || !path || (path !== ACCOUNT_PATH && !path.startsWith(`${ACCOUNT_PATH}/`))) {
    return fetch(input, init);
  }
  const token = await workspaceToken();
  const headers = new Headers(init?.headers);
  if (token) headers.set('Authorization', `Bearer ${token}`);
  return fetch(`${ACCOUNT_ROUTE.prefix}${path.slice(ACCOUNT_PATH.length)}`, {
    ...init,
    headers,
    credentials: 'omit',
  });
};

/** Forgets the cached identity, and whatever is still being asked for: the next ask is a fresh one. */
export function resetWorkspaceIdentity({ page = false } = {}) {
  // For tests: as a fresh load of the page.
  if (page) settled = false;
  turn += 1;
  current = null;
  pending = null;
}

/** The teams an account's token names, their own space aside; none for a guest. */
export { teamsOfToken };
