// `PUT` and `DELETE /api/<items>/:id/tabs/:tabId/presence` (each product's docs/specs/024-agents/agent-presence.md
// "Presence", blueprint "REST"): an agent shows itself on a tab with a status line and focus, without holding a socket.
// Token callers only, through the participation gate; the room keeps the entry and expires it on its ttl.

import { personTagFor } from '@liveworkspace/api-kit/person-tag';
import { logRefusal } from '@liveworkspace/api-kit/refusal-log';
import { RoomUnavailableError } from '@liveworkspace/api-kit/room-client';
import type { AccessLevel } from '@liveworkspace/api-schema/access-levels';
import { parseAgentPresenceRequest } from '@liveworkspace/api-schema/agent-presence';
import { resolveRef, type RefTable } from '@liveworkspace/element-model/element-refs';

/** What this route reads of a request in the item's room. */
export type AgentPresenceContext = {
  request: Request;
  env: object;
  segments: string[];
  token?: { id: string; readOnly?: boolean } | null;
  resolveOwner: () => string | null;
  waitUntil?: ((promise: Promise<unknown>) => void) | undefined;
};

type Item = { id: string; ownerId: string; teamId: string | null };

export type AgentPresenceWrite = {
  tokenId: string;
  tabId: string;
  personTag: string;
  shareCode: string | null;
  name: string;
  color: string;
  role: AccessLevel;
  status: string | null;
  focus: string[];
  ttlMs: number;
  mode: 'set';
};

export type AgentPresenceBindings<C extends AgentPresenceContext, T> = {
  /** The item's id as the logs name it (`documentId`). */
  idKey: string;
  /** The refs the product's views give a tab's elements. */
  refsOf: (tab: T) => RefTable;
  getItem: (env: C['env'], id: string) => Promise<Item | null>;
  getTab: (env: C['env'], id: string, tabId: string) => Promise<T | null>;
  getParticipant: (env: C['env'], id: string) => Promise<{ name: string; color: string } | null>;
  missingItem: (ctx: C, id: string) => Promise<Response>;
  gateParticipate: (ctx: C, item: Item, tabId: string) => Promise<boolean>;
  deniedParticipate: (ctx: C, item: Item, tabId: string) => Promise<Response>;
  /** The level the room shows the token at (PR27). The products differ: some show a Participant's token as one, the
   *  others as a Viewer. */
  levelOf: (
    ctx: C,
    item: Item,
    tabId: string,
    readOnly: boolean,
  ) => Promise<AccessLevel> | AccessLevel;
  /** The share code the caller's grant came through. */
  shareCodeOf: (ctx: C, id: string) => string | null;
  putPresence: (
    env: C['env'],
    id: string,
    write: AgentPresenceWrite,
  ) => Promise<
    { ok: true; expiresAt: number; created: boolean } | { ok: false; error: 'agent_presence_full' }
  >;
  deletePresence: (env: C['env'], id: string, tokenId: string, tabId: string) => Promise<unknown>;
  /** Counts a new entry (the Agent / Present event). */
  reportPresent: (env: C['env'], request: Request) => Promise<void>;
  json: (body: unknown, init?: ResponseInit) => Response;
  noContent: () => Response;
  notFound: () => Response;
};

/** The route for a product's own route context (`C`) and tab (`T`). */
export function createAgentPresenceRoute<C extends AgentPresenceContext, T>(
  b: AgentPresenceBindings<C, T>,
) {
  const refuse = (status: number, body: Record<string, unknown>) => b.json(body, { status });

  const roomUnavailable = (id: string, tabId: string, err: unknown) => {
    console.warn('[agent-presence] room unavailable', {
      [b.idKey]: id,
      tabId,
      error: String(err),
    });
    return refuse(503, { error: 'room_unavailable' });
  };

  // Focus refs resolved against the tab's view refs (PR8): full ids, de-duplicated, in request order; a ref matching
  // nothing or several is refused as the views refuse it.
  function resolveFocus(tab: T, refs: readonly string[]): string[] | Response {
    const table = b.refsOf(tab);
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

  async function presenceRoute(ctx: C): Promise<Response | null> {
    const { segments, request, env } = ctx;
    if (segments.length !== 6 || segments[3] !== 'tabs' || segments[5] !== 'presence') return null;
    if (request.method !== 'PUT' && request.method !== 'DELETE') return null;
    const id = segments[2]!;
    const tabId = segments[4]!;
    const token = ctx.token;
    const owner = ctx.resolveOwner();
    if (!token || !owner) return refuse(403, { error: 'presence_requires_token' });
    const item = await b.getItem(env, id);
    if (!item) return b.missingItem(ctx, id);
    // A Viewer's token shows nothing to the room (docs/specs/024-agents/agent-presence.md "Token levels"): a status
    // line and focus rings are a write in front of everyone.
    if (!(await b.gateParticipate(ctx, item, tabId))) return b.deniedParticipate(ctx, item, tabId);

    // A clear skips the tab check, so an entry on a deleted tab can still go (PR34).
    if (request.method === 'DELETE') {
      try {
        await b.deletePresence(env, id, token.id, tabId);
      } catch (err) {
        if (err instanceof RoomUnavailableError) return roomUnavailable(id, tabId, err);
        throw err;
      }
      return b.noContent();
    }

    const tab = await b.getTab(env, id, tabId);
    if (!tab) return b.notFound();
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
    const participant = await b.getParticipant(env, owner);
    const role = await b.levelOf(ctx, item, tabId, !!token.readOnly);
    let answer: Awaited<ReturnType<typeof b.putPresence>>;
    try {
      answer = await b.putPresence(env, id, {
        tokenId: token.id,
        tabId,
        personTag: await personTagFor(id, owner),
        shareCode: b.shareCodeOf(ctx, id),
        name: participant?.name ?? 'Anonymous',
        color: participant?.color ?? '#94a3b8',
        role,
        status: parsed.value.status,
        focus,
        ttlMs: parsed.value.ttlMs,
        mode: 'set',
      });
    } catch (err) {
      if (err instanceof RoomUnavailableError) return roomUnavailable(id, tabId, err);
      throw err;
    }
    if (!answer.ok) {
      console.warn('[agent-presence] room full', { [b.idKey]: id, tabId, tokenId: token.id });
      return refuse(409, { error: answer.error });
    }
    console.info('[agent-presence] set', {
      [b.idKey]: id,
      tabId,
      tokenId: token.id,
      created: answer.created,
    });
    if (answer.created) ctx.waitUntil?.(b.reportPresent(env, request));
    return b.json({
      presence: { tabId, status: parsed.value.status, focus, expiresAt: answer.expiresAt },
    });
  }

  // Every refusal of a presence request is logged here, once, with its code.
  return async function handleAgentPresenceRoute(ctx: C): Promise<Response | null> {
    const res = await presenceRoute(ctx);
    if (res && res.status >= 400)
      await logRefusal('[agent-presence] refused', res, {
        [b.idKey]: ctx.segments[2],
        tabId: ctx.segments[4],
        method: ctx.request.method,
        tokenId: ctx.token?.id ?? null,
      });
    return res;
  };
}
