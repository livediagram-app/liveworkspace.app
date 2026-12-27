// A service binding first, the public route as the fallback (liveworkspace/docs/specs/006-media/media.md "Over the
// binding", Work Tracker 1718). A Worker's fetch() to another Worker's route on its own zone (liveworkspace.app) is
// not routed to that Worker, and a request an app's api serves for the one MCP (mcp.liveworkspace.app) starts in that
// zone: so every call an api makes to a liveworkspace.app service (accounts, media, Community, telemetry) goes over a
// binding, with the public URL kept for a deploy or a local run without one.
import type { KeysFetcher } from './verify';

// What local dev (miniflare's dev registry) answers for a service binding whose Worker isn't running: a 503 with
// `Worker "<name>" not found. Make sure it is running locally.` (or, for a mismatched dev server, `Worker "<name>" is
// not compatible ...`), where a deployed binding would throw. The accounts Worker's own 503s are JSON.
const MISSING_WORKER = /^Worker "[^"]+" (?:not found|is not compatible)/;

/** Whether a binding's answer is local dev's "that Worker isn't running", not the Worker's own. */
async function boundWorkerMissing(response: Response): Promise<boolean> {
  if (response.status !== 503) return false;
  if (response.headers.get('content-type')?.includes('json')) return false;
  return MISSING_WORKER.test(await response.clone().text());
}

/**
 * `fetch` over a service binding to the accounts Worker (ACCOUNTS), falling back to the public route when there is
 * no binding, it throws for any reason but the request's own timeout, or local dev says its Worker isn't running
 * (a local run without accounts started, `boundWorkerMissing`). A Worker's fetch to another Worker's public route
 * can stall; a binding's does not.
 *
 * A `Request` goes to the binding whole (its method, headers, body and signal, with `init` laid over them), never
 * as its URL alone. One with a body keeps a clone for local dev's fallback, and a throw on it is not retried: the
 * binding may have read the body, and a write must not go twice. `once` says the same of a call made by URL: a throw
 * on the binding is the answer, never a second send.
 */
export function accountsFetch(
  via?: KeysFetcher,
  fallback: typeof fetch = fetch,
  { once = false }: { once?: boolean } = {},
): typeof fetch {
  if (!via) return fallback;
  return async (input, init) => {
    if (input instanceof Request) {
      const request = new Request(input, init);
      const spare = request.body ? request.clone() : null;
      let response: Response;
      try {
        response = await via.fetch(request);
      } catch (err) {
        if (spare || request.signal.aborted) throw err;
        return fallback(request);
      }
      if (await boundWorkerMissing(response)) return fallback(spare ?? request);
      return response;
    }
    const url = String(input);
    let response: Response;
    try {
      response = await via.fetch(url, init);
    } catch (err) {
      if (once || init?.signal?.aborted) throw err;
      return fallback(input, init);
    }
    if (await boundWorkerMissing(response)) return fallback(input, init);
    return response;
  };
}

/** The same, named for any service: a binding to the service's Worker, else the public route. */
export const bindingFetch = accountsFetch;
