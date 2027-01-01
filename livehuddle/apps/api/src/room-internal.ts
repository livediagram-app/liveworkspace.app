// The room's internal endpoints (docs/specs/015-api/api.md, Realtime model): the ones every room answers are
// @liveworkspace/api-core's (room-internal.ts); this binds them to this room and adds its own.

import { createRoomInternal, type InternalRoomBase } from '@liveworkspace/api-core/room-internal';
import { opForTheWire } from '@livehuddle/document';

/** The room's surface the internal endpoints act on. */
export type InternalRoom = InternalRoomBase & {
  closeAllIfTrashed: (op: unknown) => void;
  renamePerson: (personTag: string, name: unknown) => number;
};

// The room ops the worker originates through /mutation: a view-role visitor's comment, an agent
// changeset, a tab rename (docs/specs/024-agents/agent-changesets.md), an agent's form write.
const WORKER_MUTATION_KINDS = new Set(['el-delta', 'changeset', 'tab-meta', 'document-meta']);

/** Answer an internal endpoint, or null when the request is none of them. */
export const answerInternal = createRoomInternal<InternalRoom>({
  mutationKinds: WORKER_MUTATION_KINDS,
  opForTheWire,
  broadcast: (room, op) => room.broadcastSystemOp(op),
  heard: (room, op) => room.closeAllIfTrashed(op),
  more: async (room, request, url, readBody) => {
    // Internal: a person renamed themselves (docs/specs/014-identity/auth-and-guest-access.md "Presence names"), so their
    // sessions here, found by their person tag, go by the profile name the api read. Same trust argument as /broadcast.
    if (request.method === 'POST' && url.pathname === '/presence-name') {
      const body = (await readBody(request)) as { personTag?: unknown; name?: unknown } | null;
      if (typeof body?.personTag !== 'string' || !body.personTag) {
        return new Response('missing person', { status: 400 });
      }
      return Response.json({ renamed: room.renamePerson(body.personTag, body.name) });
    }
    return null;
  },
});
