// The platform's doors as the person: the index (search, recent, pins, inbox, calls, sends) and each app's API,
// both by the workspace token, whose audiences are every app's API (accounts.md "liveworkspace.app's own token").
// A 401 forgets the token and tries once more with a fresh one.
import { createIndexClient, IndexError, type IndexClient } from '@liveworkspace/index-client';
import { APP_ITEMS, type AppName } from '@liveworkspace/sites';
import { appOrigin, indexBase, workspaceOrigin } from '../shared/env';
import { RpcError } from '../shared/rpc';
import type { Auth } from './auth';

export type Api = ReturnType<typeof createApi>;

export function createApi(auth: Auth, doFetch: typeof fetch = (i, o) => fetch(i, o)) {
  // Every call through here: a 401 renews the token once.
  const authed: typeof fetch = async (input, init = {}) => {
    const attempt = async (force: boolean) => {
      const token = await auth.require(force);
      const headers = new Headers(init.headers);
      headers.set('Authorization', `Bearer ${token}`);
      return doFetch(input, { ...init, headers, credentials: 'omit' });
    };
    const first = await attempt(false);
    if (first.status !== 401) return first;
    await auth.forget();
    return attempt(true);
  };

  const index: IndexClient = createIndexClient({
    baseUrl: indexBase(),
    // The token rides in `authed`; the client's own header is left unset.
    getToken: () => null,
    fetch: authed,
  });

  /** One app's API, `path` under its `/api`. */
  async function app<T>(
    name: AppName,
    path: string,
    init: {
      method?: string;
      body?: unknown;
      raw?: BodyInit;
      headers?: Record<string, string>;
      signal?: AbortSignal;
    } = {},
  ): Promise<T> {
    const headers: Record<string, string> = { ...init.headers };
    let body: BodyInit | undefined = init.raw;
    if (init.body !== undefined) {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(init.body);
    }
    const res = await authed(`${appOrigin(name)}/api${path}`, {
      method: init.method ?? 'GET',
      headers,
      body,
      signal: init.signal,
    });
    if (res.status === 204) return undefined as T;
    if (!res.ok) throw await failure(res);
    return (await res.json()) as T;
  }

  /** The raw call, for answers that are not JSON (an SVG). */
  const raw = (url: string, init: RequestInit = {}) => authed(url, init);

  return {
    index,
    app,
    raw,
    itemsSegment: (name: AppName) => `${APP_ITEMS[name].apiNoun}s`,
    workspace: workspaceOrigin,
  };
}

async function failure(res: Response): Promise<RpcError> {
  const body = (await res.json().catch(() => null)) as {
    error?: unknown;
    message?: unknown;
  } | null;
  const message =
    typeof body?.message === 'string'
      ? body.message
      : typeof body?.error === 'string'
        ? body.error
        : `HTTP ${res.status}`;
  if (res.status === 401) return new RpcError('signed_out', message, 401);
  if (res.status === 403) return new RpcError('refused', message, 403);
  if (res.status === 404) return new RpcError('not_found', message, 404);
  return new RpcError('failed', message, res.status);
}

/** An index refusal as the surfaces read it. */
export function fromIndex(error: unknown): never {
  if (error instanceof IndexError) {
    const status = error.status;
    if (status === 401) throw new RpcError('signed_out', error.message, status);
    if (status === 403) throw new RpcError('refused', error.message, status);
    if (status === 404) throw new RpcError('not_found', error.message, status);
    throw new RpcError('failed', error.message, status);
  }
  throw error;
}
