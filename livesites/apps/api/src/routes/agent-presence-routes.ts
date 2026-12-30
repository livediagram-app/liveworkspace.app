// `PUT` and `DELETE /api/sites/:id/tabs/:tabId/presence` (docs/specs/024-agents/agent-presence.md "Presence",
// blueprint "REST"): an agent shows itself on a tab with a status line and focus, without holding a socket. Token
// callers only, through the participation gate; the room keeps the entry and expires it on its ttl.

import {
  parseAgentPresenceRequest,
  type AgentPresenceResult,
  type ShareRole,
} from '@livesites/api-schema';
import { computeRefs, resolveRef } from '@livesites/design';
import { frontDoorOf } from '../changesets/front-door';
import { getSite, getTab } from '../db';
import { getParticipant } from '../accounts/profiles';
import { personTagFor } from '@liveworkspace/api-kit/person-tag';
import { json, noContent, notFound } from '../responses';
import { deleteAgentPresence, putAgentPresence, RoomUnavailableError } from '../room-client';
import { reportServerEvent } from '../server-telemetry';
import type { TabDTO } from '../types';
import { logRefusal } from '@liveworkspace/api-kit/refusal-log';
import {
  deniedParticipate,
  agentLevel,
  gateParticipate,
  grantOn,
  missingSite,
  type SiteRouteContext,
} from './context';

const refuse = (status: number, body: Record<string, unknown>) => json(body, { status });

const roomUnavailable = (siteId: string, tabId: string, err: unknown) => {
  console.warn('[agent-presence] room unavailable', { siteId, tabId, error: String(err) });
  return refuse(503, { error: 'room_unavailable' });
};

// Focus refs resolved against the site's section ids and the ids of what the tab stores (PR8): full ids, de-duplicated, in request order; a ref matching
// nothing or several is refused as the views refuse it.
function resolveFocus(tab: TabDTO, refs: readonly string[]): string[] | Response {
  const table = computeRefs([
    ...(tab.site?.sections.map((s) => s.id) ?? []),
    ...tab.elements.map((el) => el.id),
  ]);
  const ids: string[] = [];
  const missing: string[] = [];
  for (const ref of refs) {
    const found = resolveRef(ref, table);
    if (found.kind === 'ambiguous')
      return refuse(400, {
        error: 'focus_ambiguous',
        ref,
        candidates: found.candidates.map((id) => table.refOf(id)),
      });
    if (found.kind === 'not-found') missing.push(ref);
    else if (!ids.includes(found.id)) ids.push(found.id);
  }
  return missing.length > 0 ? refuse(400, { error: 'focus_not_found', refs: missing }) : ids;
}

// Every refusal of a presence request is logged here, once, with its code.
export async function handleAgentPresenceRoute(ctx: SiteRouteContext): Promise<Response | null> {
  const res = await presenceRoute(ctx);
  if (res && res.status >= 400)
    await logRefusal('[agent-presence] refused', res, {
      siteId: ctx.segments[2],
      tabId: ctx.segments[4],
      method: ctx.request.method,
      tokenId: ctx.token?.id ?? null,
    });
  return res;
}

async function presenceRoute(ctx: SiteRouteContext): Promise<Response | null> {
  const { segments, request, env } = ctx;
  if (segments.length !== 6 || segments[3] !== 'tabs' || segments[5] !== 'presence') return null;
  if (request.method !== 'PUT' && request.method !== 'DELETE') return null;
  const siteId = segments[2]!;
  const tabId = segments[4]!;
  const token = ctx.token;
  const owner = ctx.resolveOwner();
  if (!token || !owner) return refuse(403, { error: 'presence_requires_token' });
  const doc = await getSite(env, siteId);
  if (!doc) return missingSite(ctx, siteId);
  // A Viewer's token shows nothing to the room (docs/specs/024-agents/agent-presence.md
  // "What a token may do"): a status line and focus rings are a write in front of everyone.
  if (!(await gateParticipate(ctx, siteId, doc.ownerId, doc.teamId, tabId)))
    return deniedParticipate(ctx, doc, tabId);

  // A clear skips the tab check, so an entry on a deleted tab can still go (PR34).
  if (request.method === 'DELETE') {
    try {
      await deleteAgentPresence(env, siteId, token.id, tabId);
    } catch (err) {
      if (err instanceof RoomUnavailableError) return roomUnavailable(siteId, tabId, err);
      throw err;
    }
    return noContent();
  }

  const tab = await getTab(env, siteId, tabId);
  if (!tab) return notFound();
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return refuse(400, { error: 'invalid_json' });
  }
  const parsed = parseAgentPresenceRequest(raw);
  if (!parsed.ok) return refuse(400, { error: parsed.code });
  const focus = resolveFocus(tab, parsed.value.focus);
  if (focus instanceof Response) return focus;
  // The entry's name and colour are the owner's (I2); its level the one the gates resolve for the token (PR27).
  const participant = await getParticipant(env, owner);
  const role: ShareRole = agentLevel(ctx, siteId, tabId, !!token.readOnly);
  let answer: Awaited<ReturnType<typeof putAgentPresence>>;
  try {
    answer = await putAgentPresence(env, {
      siteId,
      tokenId: token.id,
      tabId,
      personTag: await personTagFor(siteId, owner),
      shareCode: grantOn(ctx, siteId)?.shareCode ?? null,
      name: participant?.name ?? 'Anonymous',
      color: participant?.color ?? '#94a3b8',
      role,
      status: parsed.value.status,
      focus,
      ttlMs: parsed.value.ttlMs,
      mode: 'set',
    });
  } catch (err) {
    if (err instanceof RoomUnavailableError) return roomUnavailable(siteId, tabId, err);
    throw err;
  }
  if (!answer.ok) {
    console.warn('[agent-presence] room full', { siteId, tabId, tokenId: token.id });
    return refuse(409, { error: answer.error });
  }
  console.info('[agent-presence] set', {
    siteId,
    tabId,
    tokenId: token.id,
    created: answer.created,
  });
  if (answer.created)
    ctx.waitUntil?.(reportServerEvent(env, 'Agent', 'Present', frontDoorOf(request)));
  const presence: AgentPresenceResult = {
    tabId,
    status: parsed.value.status,
    focus,
    expiresAt: answer.expiresAt,
  };
  return json({ presence });
}
