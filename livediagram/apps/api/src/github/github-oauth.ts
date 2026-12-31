// A person's own GitHub sign-in, for this App (docs/specs/027-repositories/github-diagrams.md "The App"): the code
// GitHub sent back exchanged for their tokens, a token renewed, and one revoked. GitHub answers a refusal of either
// exchange as 200 with an `error`, so the body decides. Nothing here logs a token, a code or a body.
import {
  field,
  GITHUB_FETCH_TIMEOUT_MS,
  githubHeaders,
  type GithubApp,
} from '@liveworkspace/github-app';
import { loginOf, type GithubCaller } from './github-rest';

export type PersonTokens = {
  token: string;
  // Null when the App's tokens don't lapse.
  expiresAt: number | null;
  refreshToken: string | null;
  refreshExpiresAt: number | null;
};

const text = (value: unknown): string | null =>
  typeof value === 'string' && value !== '' ? value : null;
const after = (seconds: unknown, now: number): number | null =>
  typeof seconds === 'number' && seconds > 0 ? now + seconds * 1000 : null;

async function tokens(
  app: GithubApp,
  grant: Record<string, string>,
  now: number,
): Promise<PersonTokens | 'refused' | 'down'> {
  let body: unknown;
  try {
    const res = await fetch(`${app.web}/login/oauth/access_token`, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        'User-Agent': app.agent,
      },
      body: JSON.stringify({
        client_id: app.clientId,
        client_secret: app.clientSecret,
        ...grant,
      }),
      signal: AbortSignal.timeout(GITHUB_FETCH_TIMEOUT_MS),
    });
    if (!res.ok) return res.status >= 500 || res.status === 429 ? 'down' : 'refused';
    body = await res.json();
  } catch {
    return 'down';
  }
  const token = text(field(body, 'access_token'));
  if (!token) return field(body, 'error') === undefined ? 'down' : 'refused';
  return {
    token,
    expiresAt: after(field(body, 'expires_in'), now),
    refreshToken: text(field(body, 'refresh_token')),
    refreshExpiresAt: after(field(body, 'refresh_token_expires_in'), now),
  };
}

export const exchangePersonCode = (app: GithubApp, code: string, now: number) =>
  tokens(app, { code }, now);

export const refreshPersonToken = (app: GithubApp, refreshToken: string, now: number) =>
  tokens(app, { grant_type: 'refresh_token', refresh_token: refreshToken }, now);

/** Their whole sign-in to this App ended at GitHub, its refresh token too. A failure is logged and left: the copies
 *  here are gone either way. */
export async function revokePersonToken(app: GithubApp, token: string): Promise<void> {
  const basic = btoa(`${app.clientId}:${app.clientSecret}`);
  try {
    const res = await fetch(`${app.api}/applications/${encodeURIComponent(app.clientId)}/grant`, {
      method: 'DELETE',
      headers: { ...githubHeaders(app, `Basic ${basic}`), 'Content-Type': 'application/json' },
      body: JSON.stringify({ access_token: token }),
      signal: AbortSignal.timeout(GITHUB_FETCH_TIMEOUT_MS),
    });
    if (!res.ok) console.warn('[github-diagrams] sign-in not ended', { status: res.status });
  } catch {
    console.warn('[github-diagrams] sign-in not ended', { status: null });
  }
}

/** Who the token is, or null when GitHub doesn't say. */
export async function loginFor(c: GithubCaller): Promise<string | null> {
  try {
    const res = await fetch(`${c.app.api}/user`, {
      headers: {
        Accept: 'application/vnd.github+json',
        'User-Agent': c.app.agent,
        Authorization: `Bearer ${c.token}`,
      },
      signal: AbortSignal.timeout(GITHUB_FETCH_TIMEOUT_MS),
    });
    return res.ok ? loginOf(field(await res.json(), 'login')) : null;
  } catch {
    return null;
  }
}
