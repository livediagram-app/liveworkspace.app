// Who may listen, and the socket they listen on (livemanage/docs/specs/015-api/api.md "Live updates"). Each is asked what a
// read of the same thing is asked, so nobody hears of a change to what they couldn't open.
import { ownSpaceIdOf } from '@liveworkspace/api-schema/own-space';
import { putAwayGate, standingOfGrant } from '@liveworkspace/index-app';
import { INDEX_APP, type ItemGrant } from '../index-service';
import {
  badRequest,
  forbidden,
  json,
  notFound,
  PUT_AWAY_ANSWERS,
  signInRequired,
} from '../responses';
import { roomOf, withIndex, type RouteContext } from '../routes/context';
import type { Env } from '../types';
import { LISTENER, spaceObject } from './listeners';
import { LISTEN_MS, openTicket, sealTicket } from './ticket';

async function ticketTo(env: Env, to: string, code: string | null): Promise<Response> {
  const ticket = await sealTicket(env, to, code, Date.now());
  const path = `/live/${encodeURIComponent(to)}?t=${encodeURIComponent(ticket)}`;
  return json({ path, lastsMs: LISTEN_MS });
}

/** `POST /api/persons/<id>/live`, for whoever `grant` lets open them. */
export async function listenToPerson(
  ctx: RouteContext,
  id: string,
  grant: ItemGrant,
): Promise<Response> {
  if (ctx.token) return forbidden('needs_a_person');
  // A link to one tab opens nothing of a person.
  if (grant.tab !== null) return forbidden();
  const standing = await roomOf(ctx.env, id).takeGrantStanding(standingOfGrant(grant));
  return putAwayGate(standing, PUT_AWAY_ANSWERS) ?? (await ticketTo(ctx.env, id, grant.shareCode));
}

/** `POST /api/live`: a space's list, for whoever the index lets list it. */
export async function handleLive(ctx: RouteContext): Promise<Response> {
  const { request, segments, personId, teams } = ctx;
  if (segments.length !== 2 || request.method !== 'POST') return notFound();
  if (!personId) return signInRequired();
  if (ctx.token) return forbidden('needs_a_person');
  const { space } = ((await request.json().catch(() => null)) ?? {}) as { space?: unknown };
  if (typeof space !== 'string' || !/^[\w-]{1,200}$/.test(space)) return badRequest('space');
  return withIndex(ctx, async (client) => {
    await client.listItems({ app: INDEX_APP, team: space, limit: 1 });
    const spaceId = space === 'personal' ? ownSpaceIdOf(personId, teams) : space;
    return ticketTo(ctx.env, spaceObject(spaceId), null);
  });
}

/** `GET /api/live/<what>?t=<ticket>`: the socket itself. */
export async function joinLive(request: Request, env: Env, to: string): Promise<Response> {
  const ticket = new URL(request.url).searchParams.get('t');
  const listener = await openTicket(env, ticket, to, Date.now());
  if (!listener) return notFound();
  return roomOf(env, to).fetch(
    new Request(request, {
      headers: { Upgrade: 'websocket', [LISTENER]: JSON.stringify(listener) },
    }),
  );
}
