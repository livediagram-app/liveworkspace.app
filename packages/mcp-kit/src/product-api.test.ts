import { afterEach, describe, expect, it, vi } from 'vitest';
import { runWithClientName } from './agent-name';
import type { Env } from './env';
import { ApiError, createProductApi } from './product-api';
import { runInRequest } from './request-scope';
import { runInTool } from './tool-scope';

const { apiFetch, apiJson, apiText, clientFor, postTelemetry, reportApiFailure } = createProductApi(
  {
    product: 'livedocuments',
    agentHeaders: { client: 'X-Livetest-Client', agent: 'X-Livetest-Agent' },
    errorTypeToken: (kind, tool) => (tool ? `${kind}.${tool}` : kind),
  },
);

// The api's binding and the central telemetry service (plain fetch) both record into `calls`.
function envWith(handler: (req: Request) => Response): { env: Env; calls: Request[] } {
  const calls: Request[] = [];
  const record = vi.fn(async (input: Request | string, init?: RequestInit) => {
    const req = typeof input === 'string' ? new Request(input, init) : input;
    calls.push(req);
    return handler(req);
  });
  vi.stubGlobal('fetch', record);
  const env = {
    API: { fetch: record } as unknown as Fetcher,
    OAUTH_KV: {} as KVNamespace,
    TELEMETRY_KEY: 'k',
  };
  return { env, calls };
}

afterEach(() => vi.unstubAllGlobals());

const isEventsPost = (req: Request) =>
  req.url === 'https://www.liveworkspace.app/api/telemetry/events';

describe('apiFetch', () => {
  it('forwards the bearer token and the /api path to the service binding', async () => {
    const { env, calls } = envWith(() => new Response('{}'));
    await apiFetch(env, 'lwt_abc', '/documents');
    expect(calls[0]!.headers.get('Authorization')).toBe('Bearer lwt_abc');
    expect(new URL(calls[0]!.url).pathname).toBe('/api/documents');
  });

  it('names the MCP door and the client on every call (mcp-server.md §2, Work Tracker 1381)', async () => {
    const { env, calls } = envWith(() => new Response('{}'));
    await runWithClientName(
      async () => 'Claude Code',
      () => apiFetch(env, 'lwt_abc', '/documents'),
    );
    expect(calls[0]!.headers.get('X-Livetest-Client')).toBe('mcp');
    expect(calls[0]!.headers.get('X-Livetest-Agent')).toBe('Claude Code');
    // A client that gave no name sends the door alone.
    await runWithClientName(
      async () => '',
      () => apiFetch(env, 'lwt_abc', '/documents'),
    );
    expect(calls[1]!.headers.get('X-Livetest-Client')).toBe('mcp');
    expect(calls[1]!.headers.has('X-Livetest-Agent')).toBe(false);
  });

  it('carries a caller’s own headers beside the token', async () => {
    const { env, calls } = envWith(() => new Response('{}'));
    await clientFor(env, 'lwt_abc', { 'X-Livetest-Door': 'side' }).fetch('/documents');
    expect(calls[0]!.headers.get('Authorization')).toBe('Bearer lwt_abc');
    expect(calls[0]!.headers.get('X-Livetest-Door')).toBe('side');
  });

  it('sets a JSON content-type when a body is present', async () => {
    const { env, calls } = envWith(() => new Response('{}'));
    await apiFetch(env, 't', '/documents', { method: 'POST', body: '{}' });
    expect(calls[0]!.headers.get('Content-Type')).toBe('application/json');
  });
});

describe('apiJson', () => {
  it('parses JSON on a 2xx', async () => {
    const { env } = envWith(
      () =>
        new Response(JSON.stringify({ ok: 1 }), {
          headers: { 'Content-Type': 'application/json' },
        }),
    );
    expect(await apiJson(env, 't', '/x')).toEqual({ ok: 1 });
  });

  it('throws ApiError on a non-2xx', async () => {
    const { env } = envWith(() => new Response('nope', { status: 403 }));
    await expect(apiJson(env, 't', '/x')).rejects.toBeInstanceOf(ApiError);
  });
});

describe('apiJson error telemetry (docs/specs/015-api/mcp-server.md §4.12)', () => {
  function eventsPosted(calls: Request[]): boolean {
    return calls.some(isEventsPost);
  }

  it('reports a 5xx to the Error telemetry category, then throws', async () => {
    const { env, calls } = envWith((req) =>
      isEventsPost(req)
        ? new Response(null, { status: 204 })
        : new Response('boom', { status: 503 }),
    );
    await expect(apiJson(env, 't', '/documents')).rejects.toBeInstanceOf(ApiError);
    expect(eventsPosted(calls)).toBe(true);
  });

  it('does NOT report a 4xx (expected, model-correctable)', async () => {
    const { env, calls } = envWith(() => new Response('nope', { status: 404 }));
    await expect(apiJson(env, 't', '/documents/bad')).rejects.toBeInstanceOf(ApiError);
    expect(eventsPosted(calls)).toBe(false);
  });

  // each product's docs/specs/017-telemetry/telemetry.md: a bare `Http503` can't say which tool broke. The label comes
  // from the tool scope registerTool sets up, not from each call site.
  it('labels the failure with the running tool', async () => {
    const { env, calls } = envWith((req) =>
      isEventsPost(req)
        ? new Response(null, { status: 204 })
        : new Response('boom', { status: 503 }),
    );
    await expect(
      runInTool('UpdateDocument', () => apiJson(env, 't', '/documents/x/tabs/y')),
    ).rejects.toBeInstanceOf(ApiError);
    const event = calls.find(isEventsPost)!;
    const body = await event.json<{ events: Array<{ type: string }> }>();
    expect(body.events[0]!.type).toBe('Http503.UpdateDocument');
  });

  it('reports a network failure (binding threw) as Internal, then rethrows', async () => {
    const { env, calls } = envWith((req) => {
      if (isEventsPost(req)) return new Response(null, { status: 204 });
      throw new Error('network down');
    });
    await expect(apiJson(env, 't', '/documents')).rejects.toThrow('network down');
    expect(calls.some(isEventsPost)).toBe(true);
  });
});

describe('postTelemetry', () => {
  it('never throws into the tool, even when fetch throws at once', () => {
    const { env } = envWith(() => {
      throw new Error('fetch gone');
    });
    expect(() => postTelemetry(env, 'Mcp', 'Used', 'ReadDocument')).not.toThrow();
  });

  it('speaks for livedocuments.app with its Worker key, and swallows a failed post', async () => {
    const { env, calls } = envWith(() => {
      throw new Error('post failed');
    });
    postTelemetry(env, 'Mcp', 'Used', 'ReadDocument');
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(calls[0]!.headers.get('X-Telemetry-Key')).toBe('k');
    expect(await calls[0]!.json()).toEqual({
      app: 'livedocuments.app',
      events: [{ category: 'Mcp', action: 'Used', type: 'ReadDocument' }],
    });
  });

  // The one MCP is on liveworkspace.app's zone, where the public route never reaches the telemetry Worker
  // (Work Tracker 1718): with the TELEMETRY binding it hands over, the post goes over it, at TELEMETRY_URL's path.
  it('posts over the TELEMETRY binding when the one MCP hands one over, never the public route', async () => {
    const { env, calls } = envWith(() => new Response(null, { status: 204 }));
    const bound: Request[] = [];
    const TELEMETRY = {
      fetch: async (input: string | Request, init?: RequestInit) => {
        bound.push(new Request(input, init));
        return new Response(null, { status: 204 });
      },
    } as unknown as Fetcher;
    postTelemetry(
      { ...env, TELEMETRY, TELEMETRY_URL: 'https://staging.liveworkspace.app/api/telemetry' },
      'Mcp',
      'Used',
      'ReadProject',
    );
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(bound.map((r) => r.url)).toEqual([
      'https://staging.liveworkspace.app/api/telemetry/events',
    ]);
    expect(bound[0]!.headers.get('X-Telemetry-Key')).toBe('k');
    expect(calls).toHaveLength(0);
  });

  it('posts to the service its deploy names', () => {
    const { env, calls } = envWith(() => new Response(null, { status: 204 }));
    postTelemetry(
      { ...env, TELEMETRY_URL: 'https://telemetry.test' },
      'Mcp',
      'Used',
      'ReadDocument',
    );
    expect(calls[0]!.url).toBe('https://telemetry.test/events');
  });

  it('sends nothing without a Worker key', () => {
    const { env, calls } = envWith(() => new Response(null, { status: 204 }));
    postTelemetry({ ...env, TELEMETRY_KEY: undefined }, 'Mcp', 'Used', 'ReadDocument');
    expect(calls).toHaveLength(0);
  });
});

describe('apiText', () => {
  it('returns the body and the ETag, and fails like apiJson', async () => {
    const ok = envWith(() => new Response('tab t1', { headers: { ETag: 'W/"2"' } }));
    expect(await apiText(ok.env, 't', '/documents/d/tabs/t?view=outline')).toEqual({
      text: 'tab t1',
      etag: 'W/"2"',
    });
    const bad = envWith(() => new Response('nope', { status: 404 }));
    await expect(apiText(bad.env, 't', '/x')).rejects.toBeInstanceOf(ApiError);
  });
});

// A telemetry post the runtime can cancel with the response is a post that may
// never land (each product's docs/specs/017-telemetry/telemetry.md Mcp). Inside a request, every post, the tool's
// `Mcp·Used` and an `Error·Api` failure report alike, must be handed to the
// request's waitUntil.

// The posts go to the central service over plain fetch, so that is what is stubbed.
function stubEnv() {
  const fetch = vi.fn(async () => new Response(null, { status: 204 }));
  vi.stubGlobal('fetch', fetch);
  return { env: { API: { fetch }, TELEMETRY_KEY: 'k' } as unknown as Env, fetch };
}

describe('telemetry posts outlive the response', () => {
  it('hands the Mcp·Used post to the request waitUntil', async () => {
    const { env } = stubEnv();
    const waitUntil = vi.fn();
    await runInRequest(waitUntil, async () => {
      await Promise.resolve();
      postTelemetry(env, 'Mcp', 'Used', 'ListTemplates');
    });
    expect(waitUntil).toHaveBeenCalledTimes(1);
    expect(waitUntil.mock.calls[0]![0]).toBeInstanceOf(Promise);
  });

  it('hands an api failure report to it too', () => {
    const { env } = stubEnv();
    const waitUntil = vi.fn();
    runInRequest(waitUntil, () => reportApiFailure(env, 'Http503'));
    expect(waitUntil).toHaveBeenCalledTimes(1);
  });

  it('still posts, unwatched, outside a request', () => {
    const { env, fetch } = stubEnv();
    postTelemetry(env, 'Mcp', 'Used', 'ListTemplates');
    runInRequest(null, () => postTelemetry(env, 'Mcp', 'Used', 'FindDocuments'));
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('never throws into the tool when fetch throws synchronously', () => {
    vi.stubGlobal('fetch', () => {
      throw new Error('fetch gone');
    });
    const env = { API: {}, TELEMETRY_KEY: 'k' } as unknown as Env;
    expect(() => runInRequest(vi.fn(), () => postTelemetry(env, 'Mcp', 'Used', 'X'))).not.toThrow();
  });
});
