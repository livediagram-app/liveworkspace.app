// The routes every app's API has, each the platform's own with livemanage's names given to it.
import { otherSpaces, ownSpaceOf } from '@liveworkspace/api-schema/own-space';
import { PERSON_FORMAT, SIGNED_IN_HINT_COOKIE } from '@livemanage/api-schema';
import { bearerTokenOf } from '@liveworkspace/api-kit/request-auth';
import { createPreferencesRoute } from '@liveworkspace/api-kit/preferences-route';
import { createTeamInvites } from '@liveworkspace/api-kit/team-invites';
import { clientRateKey } from '@liveworkspace/api-kit/client-ip';
import { trashPurgeDueAt } from '@liveworkspace/api-schema/trash';
import { confirmDeletionCode, requestDeletionCode } from '@liveworkspace/auth-client';
import { revokePresentedToken } from '@liveworkspace/auth-client/api-tokens';
import {
  configured,
  createAppAuth,
  decodeUtf8PkceCookie,
  encodeUtf8PkceCookie,
} from '@liveworkspace/auth-client/app-auth';
import { safeReturnPath, sameOriginPath } from '@liveworkspace/auth-client/return-path';
import {
  accountsTeamReader,
  allPages,
  createFoldersRoute,
  createTeamAccess,
  listAllFolders,
  listAllItems,
} from '@liveworkspace/index-app';
import { emptyWholeTrash, LIST_LIMIT_MAX } from '@liveworkspace/index-client';
import {
  accountCredentials,
  profileOf,
  readPreferences,
  teamPeople,
  writePreferences,
} from '../accounts';
import { accountDeletedEmail, appBaseUrl, emailEnabled, sendEmail } from '../email';
import { INDEX_APP } from '../index-service';
import {
  badRequest,
  forbidden,
  json,
  methodNotAllowed,
  missingAuth,
  noContent,
  notFound,
  rateLimited,
  signInRequired,
} from '../responses';
import { reportSignIn } from '../telemetry';
import type { Env } from '../types';
import { clientFor, requireOwner, withIndex, type RouteContext } from './context';
import { summaryOf } from './persons';

const NO_STORE = { 'Cache-Control': 'no-store' };
const HOME = '/explorer/home';

const auth = createAppAuth<Env>({
  app: 'livemanage',
  hintCookie: SIGNED_IN_HINT_COOKIE,
  pkceCookie: 'lpeople_pkce',
  refreshCookie: 'lpeople_refresh',
  safeReturnPath: (value) => sameOriginPath(safeReturnPath(value, HOME)) ?? HOME,
  encodePkce: encodeUtf8PkceCookie,
  decodePkce: decodeUtf8PkceCookie,
  json,
  notFound,
  rateLimited,
  clientRateKey,
  reportSignIn,
});
export const { handleAuth } = auth;

export const handlePreferences = createPreferencesRoute({
  readPreferences,
  writePreferences,
  json,
  badRequest,
  missingAuth,
  noContent,
  notFound,
});
export const handleFolders = createFoldersRoute({
  json,
  notFound,
  requireOwner,
  clientFor,
  folderOf: (f) => f,
});

export function handleCapabilities({ env, request, segments, url }: RouteContext): Response {
  if (segments.length !== 2) return notFound();
  if (request.method !== 'GET') return methodNotAllowed();
  return json({
    apiBase: `${url.origin}/api`,
    authEnabled: Boolean(env.ACCOUNTS_URL && env.API_RESOURCE),
    emailEnabled: emailEnabled(env),
    personFormat: PERSON_FORMAT,
    // Where the CLI signs in (packages/cli-kit). Only ever an https address.
    ...(env.OAUTH_ISSUER?.startsWith('https://')
      ? { oauthIssuer: new URL(env.OAUTH_ISSUER).origin }
      : {}),
  });
}

export async function handleParticipants(ctx: RouteContext): Promise<Response> {
  const [, , id] = ctx.segments;
  if (!id || ctx.segments.length !== 3 || ctx.request.method !== 'GET') return notFound();
  if (!ctx.personId) return signInRequired();
  return json({ participant: { id, ...(await profileOf(ctx.env, id)) } });
}

const listInvites = createTeamInvites({ accountCredentials, json });
const teamAccess = createTeamAccess();

export async function handleTeams(ctx: RouteContext): Promise<Response> {
  const { request, segments, personId, env } = ctx;
  if (request.method !== 'GET') return notFound();
  if (!personId) return signInRequired();
  const [, , teamId, what] = segments;
  if (!teamId)
    return json({
      // Beside their own space, whose people are their own to every list.
      teams: otherSpaces(ctx.teams).map(({ id, name, role }) => ({ id, name, role })),
      own: ownSpaceOf(ctx.teams),
    });
  if (teamId === 'invites' && segments.length === 3) return listInvites(ctx, personId);
  const reader = accountsTeamReader(accountCredentials(env));
  if (segments.length !== 4 || !(await teamAccess.inTeam(reader, personId, ctx.teams, teamId)))
    return notFound();
  if (what === 'library')
    return withIndex(ctx, async (client) => {
      const [items, folders] = await Promise.all([
        listAllItems(client, INDEX_APP, teamId),
        listAllFolders(client, teamId),
      ]);
      return json({ persons: items.map(summaryOf), folders });
    });
  // Names and addresses are for someone signed in, never a token (as every app's).
  if (what !== 'members' || ctx.token) return notFound();
  const members = await teamPeople(env, teamId);
  return members ? json({ members }) : notFound();
}

export async function handleTrash(ctx: RouteContext): Promise<Response> {
  const { request, segments, url } = ctx;
  if (!ctx.personId) return signInRequired();
  const [, , id, verb] = segments;
  const { method } = request;
  const teams = new Map((ctx.teams ?? []).map((team) => [team.id, team.name]));
  if (!id && method === 'GET')
    return withIndex(ctx, async (client) => {
      const items = await allPages((cursor) =>
        client
          .listTrash({ app: INDEX_APP, limit: LIST_LIMIT_MAX, ...(cursor ? { cursor } : {}) })
          .then((page) => ({ list: page.items, nextCursor: page.nextCursor })),
      );
      return json({
        trash: items.map((item) => {
          const trashedAt = item.trashedAt ?? item.updatedAt;
          return {
            id: item.id,
            name: item.title,
            teamId: item.teamId,
            teamName: item.teamId ? (teams.get(item.teamId) ?? null) : null,
            trashedAt,
            purgeAt: trashPurgeDueAt(trashedAt, item.purgeAt),
          };
        }),
      });
    });
  if (!id && method === 'DELETE') {
    const team = url.searchParams.get('team');
    if (team !== null && !teams.has(team)) return notFound();
    return withIndex(ctx, async (client) => {
      const asked = { app: INDEX_APP, ...(team ? { team } : {}) };
      return json({ purged: (await emptyWholeTrash(client.emptyTrash, asked)).purged });
    });
  }
  if (id && verb === 'restore' && segments.length === 4 && method === 'POST')
    return withIndex(ctx, async (client) =>
      json(summaryOf((await client.restoreItem(id, { fromTrash: true })).item)),
    );
  if (id && segments.length === 3 && method === 'DELETE')
    return withIndex(ctx, async (client) => {
      await client.deleteItem(id, { permanent: true, fromTrash: true });
      return noContent();
    });
  return notFound();
}

export async function handleTokens(ctx: RouteContext): Promise<Response> {
  const { request, env, segments, token, personId } = ctx;
  if (segments.length !== 3 || segments[2] !== 'current')
    return json(
      { error: 'tokens_moved', manageAt: `${appBaseUrl(env)}/explorer?settings=tokens` },
      { status: 410 },
    );
  if (!token || !personId) return forbidden('not_a_token');
  if (request.method === 'GET')
    return json({
      accountId: personId,
      accountName: (await profileOf(env, personId)).name,
      tokenId: token.id,
      tokenName: token.name ?? null,
      role: token.readOnly ? 'read-only' : 'full',
      expiresAt: token.expiresAt ?? null,
    });
  if (request.method !== 'DELETE') return methodNotAllowed();
  const secret = bearerTokenOf(request.headers.get('Authorization'));
  if (secret) await revokePresentedToken(env, secret);
  return noContent();
}

/** Closing the account takes every person they own with it: the index deletes them as accounts closes it. */
export async function handleAccount(ctx: RouteContext): Promise<Response> {
  const { request, env, segments, accountUserId, accountEmail } = ctx;
  const accessToken = bearerTokenOf(request.headers.get('Authorization'));
  const answer = ({ body, status }: { body: unknown; status: number }) =>
    json(body, { status, headers: NO_STORE });
  if (segments.length === 3 && segments[2] === 'deletion-code' && request.method === 'POST')
    return accountUserId
      ? answer(await requestDeletionCode(configured(env), accessToken))
      : missingAuth();
  if (segments.length !== 2 || request.method !== 'DELETE') return notFound();
  if (!accountUserId) return missingAuth();
  const { code } = ((await request.json().catch(() => null)) ?? {}) as { code?: unknown };
  const confirmed = await confirmDeletionCode(configured(env), accessToken, code);
  if (!confirmed.ok) return answer(confirmed.answer);
  try {
    await confirmed.closeAccount();
  } catch (error) {
    console.warn('[account] not closed', { error: String(error) });
    return json({ error: 'account_not_closed' }, { status: 502 });
  }
  if (accountEmail)
    ctx.waitUntil(sendEmail(env, { to: accountEmail, ...accountDeletedEmail(env) }));
  const headers = new Headers(NO_STORE);
  for (const cookie of auth.signedOutCookies()) headers.append('Set-Cookie', cookie);
  return json({ deleted: true }, { headers });
}
