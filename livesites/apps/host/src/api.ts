// What the host asks of livesites's own api: its Worker bound, else its origin (local development). The visitor's
// address goes with it, which the api limits by.
import type { Env } from './env';

/** The api's answer, or null when neither the binding nor an origin is set. Rejects when the api can't be reached. */
type ApiEnv = Pick<Env, 'API' | 'API_ORIGIN'>;

/** Null when this host has no api to ask. */
async function askApi(env: ApiEnv, path: string, init: RequestInit): Promise<Response | null> {
  if (env.API) return env.API.fetch(new Request(`https://api.internal${path}`, init));
  if (env.API_ORIGIN) return fetch(`${env.API_ORIGIN.replace(/\/$/, '')}${path}`, init);
  return null;
}

/** `timeoutMs`: past it, it throws. */
export function getFromApi(
  env: ApiEnv,
  path: string,
  ip: string | null,
  timeoutMs: number,
): Promise<Response | null> {
  return askApi(env, path, {
    headers: ip ? { 'CF-Connecting-IP': ip } : {},
    signal: AbortSignal.timeout(timeoutMs),
  });
}

/** `timeoutMs`: past it, it throws; the api may still have done what was asked. */
export async function postToApi(
  env: ApiEnv,
  path: string,
  body: unknown,
  ip: string | null,
  timeoutMs?: number,
): Promise<Response | null> {
  const headers = new Headers({ 'Content-Type': 'application/json', Accept: 'application/json' });
  if (ip) headers.set('CF-Connecting-IP', ip);
  return askApi(env, path, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
    ...(timeoutMs ? { signal: AbortSignal.timeout(timeoutMs) } : {}),
  });
}
