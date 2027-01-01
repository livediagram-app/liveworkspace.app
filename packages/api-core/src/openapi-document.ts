// Assembles the OpenAPI 3.1 document each api serves at GET /api/openapi.json (each product's docs/specs/015-api/
// api-documentation.md) from its route manifest (the declared surface), its generated component schemas and the auth
// metadata below. Pure and deterministic: the worker memoises the result once per isolate. No part of the heavy schema
// GENERATOR is imported here; a product's binding only consumes its committed output.

import type {
  BodySchema,
  ComponentSchemas,
  JsonSchema,
  OpenApiDocument,
} from '@liveworkspace/api-kit/openapi-types';

/** One manifest entry, as the document reads it. Each product's `openapi/manifest.ts` keeps its own full type. */
export type DocumentedRoute = {
  method: string;
  path: string;
  segment: string;
  tag: string;
  summary: string;
  /** `public`, or any mode that needs a credential. */
  auth: string;
  tokenUsable?: boolean;
  deprecated?: boolean;
  query?: { name: string; required: boolean; description: string }[];
  requestSchema?: BodySchema;
  responseSchema?: BodySchema;
  responseMediaType?: string;
  textResponse?: { description: string };
  statuses: number[];
};

export type OpenApiBindings = {
  manifest: readonly DocumentedRoute[];
  componentSchemas: ComponentSchemas;
  info: Record<string, unknown>;
  servers: OpenApiDocument['servers'];
  tags: OpenApiDocument['tags'];
  /** The writes no rate limit meets, as `post /events`: index.ts's own exceptions. */
  unlimitedWrites: readonly string[];
};

// The error envelope every 4xx/5xx shares (`responses.ts`: `{ error, message? }`).
// Not a named DTO in api-schema (it's a worker response shape), so it's defined
// here and merged into the components alongside the generated schemas.
const ERROR_SCHEMA: JsonSchema = {
  type: 'object',
  properties: {
    error: { type: 'string', description: 'Stable snake_case error token.' },
    message: { type: 'string', description: 'Optional human-readable detail.' },
  },
  required: ['error'],
};

const SECURITY_SCHEMES: Record<string, JsonSchema> = {
  // An account access token OR an API token (`lwt_…`), both presented as
  // `Authorization: Bearer <credential>` (docs/specs/014-identity/auth-and-guest-access.md, docs/specs/015-api/public-api-and-tokens.md).
  Bearer: {
    type: 'http',
    scheme: 'bearer',
    description:
      'An account access token, a guest token, or an API token (`lwt_…`). API tokens are the credential for external callers; create one in the Explorer (see the API tokens help article).',
  },
};

// `public` is an explicit empty requirement: "no auth needed" (and satisfies tooling that wants every operation's security
// stated). A guest is a Bearer too: the guest token liveworkspace mints (liveworkspace/docs/specs/003-accounts/accounts.md
// "Guests").
const securityFor = (auth: string): Record<string, string[]>[] =>
  auth === 'public' ? [] : [{ Bearer: [] }];

function bodyToSchema(body: BodySchema): JsonSchema {
  return typeof body === 'string' ? { $ref: `#/components/schemas/${body}` } : body;
}

// `/documents/{id}` → ['id']. Drives the generated path-parameter list so the
// manifest doesn't repeat them.
function pathParams(path: string): string[] {
  return [...path.matchAll(/\{(\w+)\}/g)].map((m) => m[1]!);
}

function operationId(route: DocumentedRoute): string {
  const slug = route.path.replace(/[{}]/g, '').split('/').filter(Boolean).join('-');
  return `${route.method.toLowerCase()}-${slug}`;
}

// 429 is applied in index.ts BEFORE dispatch, so no manifest entry declares it
// and none ever would. The help centre's errors-and-rate-limits article already
// tells integrators to expect it and back off; the machine-readable document
// they point a client generator at said nothing, on any operation.
//
// Derived here rather than added to each entry because the rule is global.
// Writing it out 60-odd times by hand is the kind of copy that goes stale one
// route at a time.
//
// Mirrors index.ts exactly, which means NOT every operation:
//   - writes share a per-owner (or per-token) budget, except POST /events
//     (docs/specs/017-telemetry/telemetry.md: telemetry must not be throttled into silence);
//   - GETs are throttled only under a token, so only the token-usable ones;
//   - every GET under /share is throttled per IP, to blunt share-code guessing;
//   - the room-ticket mint is exempt, because a 429 there costs a member their
//     whole realtime session (docs/specs/015-api/api.md).
// A read that no token can reach cannot 429, and saying otherwise would send
// an integrator writing retry logic for a status it will never see.
function isRateLimited(route: DocumentedRoute, unlimitedWrites: ReadonlySet<string>): boolean {
  const id = `${route.method.toLowerCase()} ${route.path}`;
  if (route.method === 'GET') return route.tokenUsable === true || route.segment === 'share';
  return !unlimitedWrites.has(id);
}

function responsesFor(
  route: DocumentedRoute,
  unlimitedWrites: ReadonlySet<string>,
): Record<string, unknown> {
  const responses: Record<string, unknown> = {};
  const success = route.statuses.find((s) => s >= 200 && s < 300);
  if (isRateLimited(route, unlimitedWrites) && !route.statuses.includes(429)) {
    responses['429'] = {
      description: 'Rate limited. Back off and retry.',
      content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } },
    };
  }
  for (const status of route.statuses) {
    const key = String(status);
    if (status === success) {
      if (status === 204 || !route.responseSchema) {
        responses[key] = { description: 'Success.' };
      } else {
        responses[key] = {
          description: route.textResponse
            ? `Success. ${route.textResponse.description}`
            : 'Success.',
          content: {
            [route.responseMediaType ?? 'application/json']: {
              schema: bodyToSchema(route.responseSchema),
            },
            ...(route.textResponse ? { 'text/plain': { schema: { type: 'string' } } } : {}),
          },
        };
      }
    } else if (status === 302) {
      responses[key] = { description: 'Found: a redirect, named by the Location header.' };
    } else if (status === 101) {
      responses[key] = { description: 'Switching Protocols (WebSocket upgrade).' };
    } else {
      responses[key] = {
        description: 'Error.',
        content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } },
      };
    }
  }
  return responses;
}

function operationFor(
  route: DocumentedRoute,
  unlimitedWrites: ReadonlySet<string>,
): Record<string, unknown> {
  const params = [
    ...pathParams(route.path).map((name) => ({
      name,
      in: 'path',
      required: true,
      schema: { type: 'string' },
    })),
    ...(route.query ?? []).map((q) => ({
      name: q.name,
      in: 'query',
      required: q.required,
      description: q.description,
      schema: { type: 'string' },
    })),
  ];

  const op: Record<string, unknown> = {
    tags: [route.tag],
    summary: route.summary,
    operationId: operationId(route),
    responses: responsesFor(route, unlimitedWrites),
  };
  if (route.tokenUsable) op['x-token-usable'] = true;
  if (route.deprecated) op.deprecated = true;
  op.security = securityFor(route.auth);
  if (params.length) op.parameters = params;
  if (route.requestSchema) {
    const isBinary =
      typeof route.requestSchema !== 'string' && route.requestSchema.format === 'binary';
    op.requestBody = {
      required: true,
      content: {
        [isBinary ? 'application/octet-stream' : 'application/json']: {
          schema: bodyToSchema(route.requestSchema),
        },
      },
    };
  }
  return op;
}

/** Build the full OpenAPI 3.1 document. Deterministic; safe to memoise. */
export function buildOpenApi(b: OpenApiBindings): OpenApiDocument {
  const unlimitedWrites = new Set(b.unlimitedWrites);
  const paths: Record<string, Record<string, unknown>> = {};
  for (const route of b.manifest) {
    (paths[route.path] ??= {})[route.method.toLowerCase()] = operationFor(route, unlimitedWrites);
  }
  return {
    openapi: '3.1.0',
    info: b.info,
    servers: b.servers,
    tags: b.tags,
    paths,
    components: {
      schemas: { ...b.componentSchemas, Error: ERROR_SCHEMA },
      securitySchemes: SECURITY_SCHEMES,
    },
  };
}
