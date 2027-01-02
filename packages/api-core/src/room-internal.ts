// An item room's internal endpoints (each product's docs/specs/015-api/api.md, Realtime model): calls the api worker
// makes into the Durable Object after a privileged action. Not exposed publicly: the worker stubs the room, which never
// traverses Cloudflare's edge, so these paths are implicitly internal and their bodies trusted. Every other request is a
// WebSocket upgrade, which the room answers itself. Each api's `room-internal.ts` binds this once.

import { parseAccessCloseMatch, type AccessCloseMatch } from '@liveworkspace/api-kit/room-access';

/** The room's surface every product's internal endpoints act on. */
export type InternalRoomBase = {
  broadcastSystemOp: (op: unknown) => void;
  closeSessionsOfChangedLink: (op: unknown) => void;
  clearAgentsFor: (op: unknown) => Promise<void>;
  closeSessionsForAccessChange: (close: AccessCloseMatch) => void;
  purge: () => Promise<void>;
  handleAgentPresence: (request: Request, url: URL) => Promise<Response>;
  sequenceMutation: (from: string, op: unknown) => number;
  readSelections: (tabId: string, person: string) => Promise<unknown>;
  readLedger: (tabId: string, since?: number) => Promise<unknown>;
  epoch: () => string;
};

/** The JSON body of an internal worker call, or null when it doesn't parse as an object. */
export type InternalBody = Record<string, unknown> | null;

export type RoomInternalBindings<R extends InternalRoomBase> = {
  /** The room ops the worker originates through /mutation (a comment, an agent changeset, a rename, and what else this
   *  product's api writes): any other kind is refused, but for `tab-saved`, which every product's tab save sends. */
  mutationKinds: ReadonlySet<string>;
  /** An op as the room's sockets are sent it. */
  opForTheWire: (op: unknown) => unknown;
  /** Sends a system op, in the room's ordered stream when the worker asks for that and the product has it. */
  broadcast: (room: R, op: unknown, ordered: boolean) => void;
  /** What a system op does to this room beside reaching its sockets, once the sessions of a changed link are closed. */
  heard: (room: R, op: unknown) => void;
  /** The endpoints only this room has; null for any other path. */
  more: (
    room: R,
    request: Request,
    url: URL,
    readBody: (request: Request) => Promise<InternalBody>,
  ) => Promise<Response | null>;
};

export function createRoomInternal<R extends InternalRoomBase>(b: RoomInternalBindings<R>) {
  /** Answer an internal endpoint, or null when the request is none of them. */
  return async function answerInternal(
    room: R,
    request: Request,
    url: URL,
  ): Promise<Response | null> {
    const { method } = request;
    const post = method === 'POST';
    // After a privileged action every connected client should learn about immediately (a share link revoked, say). Body
    // is `{ op: RoomOp }` and the op gets broadcast with a synthetic `from: 'system'` so the frontend handler can
    // distinguish it from a peer's op.
    if (post && url.pathname === '/broadcast') {
      const body = await readBody(request);
      const op = body?.op;
      if (!op) return new Response('missing op', { status: 400 });
      b.broadcast(room, op, body.ordered === true);
      room.closeSessionsOfChangedLink(op);
      b.heard(room, op);
      await room.clearAgentsFor(op);
      return new Response(null, { status: 204 });
    }
    // An access change the api made (a share password set, a member leaving their team) ends the sessions it affects, and
    // tells nobody else (docs/specs/015-api/api.md "Access changes end the sessions they affect").
    if (post && url.pathname === '/close-sessions') {
      const close = parseAccessCloseMatch(await readBody(request));
      if (!close) return new Response('unknown match', { status: 400 });
      room.closeSessionsForAccessChange(close);
      return new Response(null, { status: 204 });
    }
    // The item was removed for good (a Trash purge, Take Offline, account deletion), so everything the room kept about
    // it goes too (docs/specs/015-api/api.md "Purging a room").
    if (post && url.pathname === '/purge') {
      await room.purge();
      return new Response(null, { status: 204 });
    }
    if (url.pathname === '/presence' && (method === 'PUT' || method === 'DELETE')) {
      return room.handleAgentPresence(request, url);
    }
    // A change the WORKER made (docs/specs/012-collaboration/collab-race-hardening.md), relayed into the ordered stream
    // like a peer's mutation: sequenced, logged for catch-up, sent to everybody. A view-role visitor's comment is
    // written by the api, not by a client socket (the room refuses view-role mutations), so without this editors never
    // saw it and their next save erased it. An agent changeset and a rename the api applied
    // (docs/specs/024-agents/agent-changesets.md) take the same path, one seq and one catch-up slot each whatever
    // their size.
    if (post && url.pathname === '/mutation') {
      const op = (await readBody(request))?.op;
      const kind = (op as { kind?: unknown } | undefined)?.kind;
      if (typeof kind !== 'string' || !(kind === 'tab-saved' || b.mutationKinds.has(kind))) {
        return new Response('bad op', { status: 400 });
      }
      room.sequenceMutation('system', b.opForTheWire(op));
      return new Response(null, { status: 204 });
    }
    // Every selection on a tab, for the api's held check (docs/specs/024-agents/agent-changesets.md "Held elements").
    if (method === 'GET' && url.pathname === '/selections') {
      const tabId = url.searchParams.get('tab');
      if (!tabId) return new Response('missing tab', { status: 400 });
      const selections = await room.readSelections(tabId, url.searchParams.get('person') ?? '');
      return Response.json({ selections });
    }
    // A tab's collaboration ledger (docs/specs/012-collaboration/collab-race-hardening.md phase 3), which the api merges
    // into a save before storing it so a stale snapshot can't erase an answer the room has seen.
    if (method === 'GET' && url.pathname === '/ledger') {
      const tabId = url.searchParams.get('tab');
      if (!tabId) return new Response('missing tab', { status: 400 });
      // The saver's cursor is only meaningful in this room's epoch. From any other, we can't tell what it has seen, so
      // merge nothing.
      if (url.searchParams.get('epoch') !== room.epoch()) return Response.json({ elements: {} });
      // The saver's cursor seq: only the entries that can change its merge go back (room-ledger-store.ts).
      const since = Number(url.searchParams.get('since') ?? Number.NaN);
      return Response.json(
        await room.readLedger(tabId, Number.isInteger(since) && since >= 0 ? since : undefined),
      );
    }
    return b.more(room, request, url, readBody);
  };
}

async function readBody(request: Request): Promise<InternalBody> {
  try {
    const body: unknown = await request.json();
    return body && typeof body === 'object' ? (body as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}
