// Thin client for a product's api worker over the service binding (each product's docs/specs/015-api/mcp-server.md §2),
// over the shared `@liveworkspace/api-client`. Every call forwards the caller's Bearer lwt_ token; the api resolves it
// to the owning account and applies the SAME authorization every route already enforces, so the MCP needs no special
// privilege and adds no business logic.
import { createApiClient, type ApiClient } from '@liveworkspace/api-client';
import {
  sendTelemetryBatch,
  type TelemetryApp,
  type TelemetryBatch,
} from '@liveworkspace/telemetry';
import { withAgentHeaders, type McpAgentHeaders } from './agent-name';
import type { Env } from './env';
import { oneTabClient, type OneTabItem } from './one-tab';
import { keepAlive } from './request-scope';
import { shareHeaders } from './share-scope';
import { currentTool } from './tool-scope';

export { ApiError } from '@liveworkspace/api-client';

type ProductName<Site> = Site extends `${infer Name}.app` ? Name : never;

/** The api calls and the telemetry posts of one product's tools. */
export function createProductApi(f: {
  /** `livedocuments`: its api's service name, and with `.app` the site its telemetry speaks for. */
  product: ProductName<TelemetryApp>;
  /** The headers every api call names its door and its client in. */
  agentHeaders: McpAgentHeaders;
  /** The product's label for a failure (its api-schema). */
  errorTypeToken: (kind: string, tool: string | null) => string;
  /** The product's item, where a share link may open one tab of it (one-tab.ts). */
  oneTab?: OneTabItem;
}) {
  // Service-binding requests ignore the host; the path is what the api routes on (it dispatches on the segment after
  // `/api`). A stable internal host keeps logs readable.
  const apiBase = `https://${f.product}-api/api`;

  // The client for one caller (`headers` rides every call): their token, and failures reported as the running tool's (each product's docs/specs/015-api/mcp-server.md §4.12).
  function clientFor(
    env: Env,
    token: string,
    headers: Readonly<Record<string, string>> = {},
  ): ApiClient {
    const client = createApiClient({
      baseUrl: apiBase,
      // Every call says it came through the MCP and which client made it (mcp-server.md §2, Work Tracker 1381).
      fetch: async (request) => env.API.fetch(await withAgentHeaders(request, f.agentHeaders)),
      // The share link the running tool was given, when it was given one (item-link.ts).
      headers: () => ({ Authorization: `Bearer ${token}`, ...shareHeaders(), ...headers }),
      onFailure: (kind) => reportApiFailure(env, kind),
    });
    return f.oneTab ? oneTabClient(client, f.oneTab) : client;
  }

  function apiFetch(
    env: Env,
    token: string,
    path: string,
    init: RequestInit = {},
  ): Promise<Response> {
    return clientFor(env, token).fetch(path, init);
  }

  // Fire-and-forget anonymous telemetry to liveworkspace's central service (liveworkspace/docs/specs/008-telemetry/telemetry.md),
  // handed to the request's waitUntil (request-scope.ts) so the runtime can't cancel it when the response
  // goes out. A Worker sends no Origin, so the post carries the product's Worker key; without one there is
  // nothing to send. Whether it is stored is the service's call (its TELEMETRY_ENABLED).
  function postTelemetry(env: Env, category: string, action: string, type: string): void {
    const key = env.TELEMETRY_KEY;
    if (!key) return;
    const batch: TelemetryBatch = { app: `${f.product}.app`, events: [{ category, action, type }] };
    try {
      keepAlive(
        sendTelemetryBatch(env, key, batch).then(
          () => {},
          () => {},
        ),
      );
    } catch {
      // Telemetry never fails a tool.
    }
  }

  // Fetch + parse JSON, throwing ApiError on a non-2xx so tools surface a clear, model-correctable message.
  // A 5xx or a request that never completed is reported to the Error category; a 4xx is model-correctable
  // input, never reported.
  function apiJson<T>(env: Env, token: string, path: string, init: RequestInit = {}): Promise<T> {
    return clientFor(env, token).json<T>(path, init);
  }

  // A text answer (an item's view, each product's docs/specs/024-agents/document-views.md) with its ETag, failing exactly
  // as apiJson does.
  async function apiText(
    env: Env,
    token: string,
    path: string,
  ): Promise<{ text: string; etag: string | null }> {
    const { body, etag } = await clientFor(env, token).text(path);
    return { text: body, etag };
  }

  // One MCP-side api failure to the Error category, labelled with the tool that was running
  // (`Http503.UpdateDocument`, `Internal.FindDocuments`; docs/specs/017-telemetry/telemetry.md).
  function reportApiFailure(env: Env, kind: string): void {
    postTelemetry(env, 'Error', 'Api', f.errorTypeToken(kind, currentTool()));
  }

  return { clientFor, apiFetch, apiJson, apiText, postTelemetry, reportApiFailure };
}
