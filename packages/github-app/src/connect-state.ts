// The one-time state a trip to GitHub carries, and its other half. The state travels through GitHub in an address
// anyone can be sent, so on its own it proves nothing. The binder never leaves the browser that started (an HttpOnly
// cookie the api sets and the callback reads back): whoever finishes on GitHub must be in that browser, or an item
// would take the installation of anyone the link was sent to. Only a hash of both is kept.
import { base64url } from './app-auth';
import { GITHUB_CALLBACK_PATH } from './settings';

const STATE_BYTES = 32;
/** The length of a secret or a binder: 32 bytes, base64url. */
export const STATE_SECRET_LENGTH = 43;

async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export const newStateSecret = (): string =>
  base64url(crypto.getRandomValues(new Uint8Array(STATE_BYTES)));

/** What is kept of a state: the hash of both halves. */
export const connectStateHash = (secret: string, binder: string): Promise<string> =>
  sha256Hex(`${secret}.${binder}`);

/** The name of the cookie that carries a state's binder: one per state, so two connects at once keep their own. */
export const stateCookieName = async (prefix: string, secret: string): Promise<string> =>
  `${prefix}${(await sha256Hex(secret)).slice(0, 16)}`;

/** The cookie's `Set-Cookie`, sent back only to the callback. */
export const stateCookie = (
  name: string,
  value: string,
  maxAgeSeconds: number,
  secure: boolean,
): string =>
  `${name}=${value}; HttpOnly; SameSite=Lax; Path=${GITHUB_CALLBACK_PATH}; Max-Age=${maxAgeSeconds}${secure ? '; Secure' : ''}`;

export function cookieOf(request: Request, name: string): string | null {
  for (const part of (request.headers.get('Cookie') ?? '').split(';')) {
    const eq = part.indexOf('=');
    if (eq > 0 && part.slice(0, eq).trim() === name) return part.slice(eq + 1).trim();
  }
  return null;
}
