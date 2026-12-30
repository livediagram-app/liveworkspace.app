// A post from the host to livesites's own api: its Worker bound, else its origin (local development). The visitor's
// address goes with it, which the api limits by.
import type { Env } from './env';

/** The api's answer, or null when neither the binding nor an origin is set. Rejects when the api can't be reached. */
export async function postToApi(
  env: Pick<Env, 'API' | 'API_ORIGIN'>,
  path: string,
  body: unknown,
  ip: string | null,
): Promise<Response | null> {
  const headers = new Headers({ 'Content-Type': 'application/json', Accept: 'application/json' });
  if (ip) headers.set('CF-Connecting-IP', ip);
  const init: RequestInit = { method: 'POST', headers, body: JSON.stringify(body) };
  if (env.API) return env.API.fetch(new Request(`https://api.internal${path}`, init));
  if (env.API_ORIGIN) return fetch(`${env.API_ORIGIN.replace(/\/$/, '')}${path}`, init);
  return null;
}
