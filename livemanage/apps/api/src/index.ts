// livemanage's API Worker: who is asking, what they may spend, and which route answers.
import {
  apiRouteLabel,
  BUILD_ID_HEADER,
  errorTypeToken,
  hasApiTokenPrefix,
  isApiTokenFormat,
  PERSON_FORMAT,
  PERSON_FORMAT_HEADER,
} from '@livemanage/api-schema';
import { bearerTokenOf } from '@liveworkspace/api-kit/request-auth';
import { createTokenBearer } from '@liveworkspace/api-kit/bearer-credentials';
import { clientRateKey } from '@liveworkspace/api-kit/client-ip';
import { imageGateBytes, leavesImageUploadUnread } from '@liveworkspace/api-kit/image-upload';
import { withCappedBody } from '@liveworkspace/api-kit/request-body';
import {
  guardRequest,
  UNAVAILABLE_RETRY_AFTER_SECONDS,
} from '@liveworkspace/api-kit/request-failure';
import { serviceKeysHandler, serviceKeysObject } from '@liveworkspace/api-kit/service-keys';
import { createShareCodeDoor } from '@liveworkspace/api-kit/share-code-guesses';
import { AccountsUnavailable, resolveApiToken } from '@liveworkspace/auth-client/api-tokens';
import { getPersonIdentity } from './accounts';
import { handleLive, joinLive } from './live/routes';
import { announcePhotos } from './media';
import { PersonRoom as PersonRoomObject } from './person/room';
import { CORS_HEADERS, forbidden, json, notFound, payloadTooLarge, rateLimited } from './responses';
import type { RouteContext } from './routes/context';
import { automationHook, emailOptOut, internalItems } from './routes/doors';
import { handleImages } from './routes/images';
import { handleOpenapi } from './routes/openapi';
import { handleActions, handlePersons, handleShare } from './routes/persons';
import {
  handleAccount,
  handleAuth,
  handleCapabilities,
  handleFolders,
  handleParticipants,
  handlePreferences,
  handleTeams,
  handleTokens,
  handleTrash,
} from './routes/workspace';
import { handleEvents, reportServerEvent } from './telemetry';
import type { Env } from './types';

export const PersonRoom = serviceKeysObject(PersonRoomObject);

/** The longest record is far under it. */
const BODY_BYTES_MAX = 2_000_000;
/** A new person may come with their whole file. */
const FILE_BYTES_MAX = 10_000_000;
const WRITES = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
const shareCodeDoor = createShareCodeDoor(json);

const readTokenBearer = createTokenBearer({
  json,
  unavailable: () =>
    json(
      { error: 'accounts_unavailable' },
      { status: 503, headers: { 'Retry-After': String(UNAVAILABLE_RETRY_AFTER_SECONDS) } },
    ),
  isUnavailable: (error: unknown) => error instanceof AccountsUnavailable,
  hasTokenPrefix: hasApiTokenPrefix,
  isTokenFormat: isApiTokenFormat,
  resolve: resolveApiToken,
});

const ROUTES: Readonly<Record<string, (ctx: RouteContext) => Response | Promise<Response>>> = {
  account: handleAccount,
  actions: handleActions,
  capabilities: handleCapabilities,
  events: handleEvents,
  folders: handleFolders,
  images: handleImages,
  live: handleLive,
  'openapi.json': handleOpenapi,
  participants: handleParticipants,
  persons: handlePersons,
  preferences: handlePreferences,
  teams: handleTeams,
  tokens: handleTokens,
  trash: handleTrash,
};

async function answer(
  request: Request,
  env: Env,
  waitUntil: (promise: Promise<unknown>) => void,
): Promise<Response> {
  if (request.method === 'OPTIONS') return new Response(null, { headers: CORS_HEADERS });
  const url = new URL(request.url);
  const segments = url.pathname.replace(/^\//, '').replace(/\/$/, '').split('/');
  const [root, resource = ''] = segments;
  if (root !== 'api') return notFound();
  if (resource === 'auth') return handleAuth(request, env, segments, waitUntil);
  if (resource === 'internal') return internalItems(request, env, waitUntil);
  if (resource === 'hooks') return automationHook(request, env);
  if (resource === 'email-optout') return emailOptOut(request, env);

  if (
    resource === 'live' &&
    segments.length === 3 &&
    request.headers.get('Upgrade') === 'websocket'
  )
    return joinLive(request, env, decodeURIComponent(segments[2]!));

  const bearer = bearerTokenOf(request.headers.get('Authorization'));
  const identity = await getPersonIdentity(env, request);
  // A guest's session opens nothing here.
  const account = identity?.kind === 'account' ? identity : null;
  const read = identity ? null : await readTokenBearer(env, bearer, url.pathname);
  if (read && !read.ok) return read.response;
  const token = read?.value ?? null;
  const personId = account?.userId ?? token?.ownerId ?? null;

  const writes = WRITES.has(request.method);
  const revokesItself = request.method === 'DELETE' && resource === 'tokens';
  if (token?.readOnly && writes && !revokesItself) return forbidden('read_only_token');
  if (writes) {
    const brings = resource === 'persons' && segments.length === 2;
    const most =
      resource === 'images' ? imageGateBytes(env) : brings ? FILE_BYTES_MAX : BODY_BYTES_MAX;
    // With Pro on, an upload's own route reads it, no further than the uploader's plan allows.
    if (!leavesImageUploadUnread(env, request.method, segments)) {
      const capped = await withCappedBody(request, most);
      if (!capped) return payloadTooLarge();
      request = capped;
    }
  }
  const limiter = writes ? env.WRITE_RATE_LIMITER : token ? env.API_TOKEN_READ_RATE_LIMITER : null;
  if (limiter && resource !== 'events') {
    const key = token
      ? `token:${token.tokenId}`
      : (personId ?? `anonymous:${clientRateKey(request)}`);
    if (!(await limiter.limit({ key })).success) return rateLimited();
  }
  const ctx: RouteContext = {
    request,
    env,
    url,
    segments,
    accountUserId: account?.userId ?? null,
    accountEmail: account?.email ?? null,
    personId,
    resolveOwner: () => personId,
    token: token && {
      id: token.tokenId,
      readOnly: token.readOnly,
      name: token.name,
      expiresAt: token.expiresAt,
    },
    bearer: identity ? bearer : null,
    teams: account?.teams ?? token?.teams ?? null,
    waitUntil,
  };
  if (resource === 'share')
    return shareCodeDoor(
      { request, segments, limiter: env.SHARE_RATE_LIMITER, tokenId: token?.tokenId },
      () => handleShare(ctx),
    );
  const route = Object.hasOwn(ROUTES, resource) ? ROUTES[resource] : undefined;
  return route ? route(ctx) : notFound();
}

const worker = {
  async fetch(request: Request, env: Env, execution?: ExecutionContext): Promise<Response> {
    const waitUntil = (promise: Promise<unknown>) => execution?.waitUntil(promise);
    const response = await guardRequest(
      () => answer(request, env, waitUntil),
      () => {
        const route = apiRouteLabel(request.method, request.url);
        return {
          route,
          json,
          reportCrash: () =>
            waitUntil(reportServerEvent(env, 'Error', 'Api', errorTypeToken('Internal', route))),
        };
      },
    );
    // A socket can't be copied into another answer.
    if (response.status === 101) return response;
    const answered = new Response(response.body, response);
    answered.headers.set(PERSON_FORMAT_HEADER, String(PERSON_FORMAT));
    if (env.BUILD_ID) answered.headers.set(BUILD_ID_HEADER, env.BUILD_ID);
    return answered;
  },
  async scheduled(_event: ScheduledController, env: Env, execution: ExecutionContext) {
    execution.waitUntil(
      announcePhotos(env).catch((error: unknown) =>
        console.error('[media] refs announce failed', { error: String(error) }),
      ),
    );
  },
} satisfies ExportedHandler<Env>;

export default serviceKeysHandler(worker);
