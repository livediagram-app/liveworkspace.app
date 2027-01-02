// What every route is handed: who is asking, already checked, and the index as they reach it.
import type { TeamClaim } from '@liveworkspace/auth-client';
import { indexRefusal } from '@liveworkspace/index-app';
import type { IndexClient } from '@liveworkspace/index-client';
import { indexService, type GrantCaller } from '../index-service';
import { json, signInRequired } from '../responses';
import type { Env } from '../types';

export type RouteContext = {
  request: Request;
  env: Env;
  url: URL;
  segments: string[];
  /** The signed-in browser's account, or null for a token's. */
  accountUserId: string | null;
  accountEmail: string | null;
  /** The account asking, by either. There is no other kind of caller: people's files have no guests. */
  personId: string | null;
  resolveOwner: () => string | null;
  token: { id: string; readOnly?: boolean; name?: string | null; expiresAt?: number } | null;
  bearer: string | null;
  teams: TeamClaim[] | null;
  waitUntil: (promise: Promise<unknown>) => void;
};

export function grantCallerOf({
  request,
  token,
  personId,
  teams,
  bearer,
}: RouteContext): GrantCaller {
  const visitor = request.headers.get('CF-Connecting-IP');
  if (!token) return { kind: 'bearer', token: bearer, visitor };
  return {
    kind: 'delegate',
    personId: personId ?? '',
    teams: (teams ?? []).map((team) => team.id),
    visitor,
  };
}

export const requireOwner = (ctx: { resolveOwner: () => string | null }): string | Response =>
  ctx.resolveOwner() ?? signInRequired();

export const clientFor = (ctx: RouteContext): IndexClient | Response =>
  indexService.clientFor(ctx.env, grantCallerOf(ctx)) ??
  json({ error: 'index_unavailable' }, { status: 503 });

export function refusal(error: unknown): Response {
  const { status, ...answer } = indexRefusal(error);
  return json(answer, { status });
}

/** Runs `ask` with the index, or answers why it can't. */
export async function withIndex(
  ctx: RouteContext,
  ask: (client: IndexClient) => Promise<Response>,
): Promise<Response> {
  const client = clientFor(ctx);
  if (client instanceof Response) return client;
  try {
    return await ask(client);
  } catch (error) {
    return refusal(error);
  }
}

export const roomOf = (env: Env, id: string) => env.PERSON_ROOM.get(env.PERSON_ROOM.idFromName(id));
