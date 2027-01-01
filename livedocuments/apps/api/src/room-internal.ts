// The room's internal endpoints (docs/specs/015-api/api.md, Realtime model): the ones every room answers are
// @liveworkspace/api-core's (room-internal.ts); this binds them to this room and adds its own.

import { createRoomInternal, type InternalRoomBase } from '@liveworkspace/api-core/room-internal';
import { opForTheWire } from '@livedocuments/document';

/** The room's surface the internal endpoints act on. */
export type InternalRoom = InternalRoomBase & {
  closeAllIfTrashed: (op: unknown) => void;
  readHolds: (tabId: string) => unknown;
};

// The room ops the worker originates through /mutation: a view-role visitor's comment, an agent
// changeset, a tab rename (docs/specs/024-agents/agent-changesets.md), an agent's article writing
// (docs/specs/024-agents/pages-for-agents.md).
const WORKER_MUTATION_KINDS = new Set([
  'el-delta',
  'changeset',
  'tab-meta',
  'document-meta',
  'article',
]);

/** Answer an internal endpoint, or null when the request is none of them. */
export const answerInternal = createRoomInternal<InternalRoom>({
  mutationKinds: WORKER_MUTATION_KINDS,
  opForTheWire,
  broadcast: (room, op) => room.broadcastSystemOp(op),
  heard: (room, op) => room.closeAllIfTrashed(op),
  more: async (room, request, url) => {
    // Internal: every live paragraph hold on a tab, for the api's held check on an agent's article write
    // (docs/specs/024-agents/pages-for-agents.md "Held paragraphs"). Same trust argument as /broadcast.
    if (request.method === 'GET' && url.pathname === '/holds') {
      const tabId = url.searchParams.get('tab');
      if (!tabId) return new Response('missing tab', { status: 400 });
      return Response.json({ holds: room.readHolds(tabId) });
    }
    return null;
  },
});
