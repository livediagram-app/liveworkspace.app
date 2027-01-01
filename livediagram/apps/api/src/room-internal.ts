// The room's internal endpoints (docs/specs/015-api/api.md, Realtime model): the ones every room answers are
// @liveworkspace/api-core's (room-internal.ts); this binds them to this room and adds its own.

import { createRoomInternal, type InternalRoomBase } from '@liveworkspace/api-core/room-internal';
import { opForTheWire } from '@livediagram/document';
import { LEDGER_LOCK_ELEMENTS_MAX } from '@liveworkspace/api-kit/room-ledger-store';

/** The room's surface the internal endpoints act on. */
export type InternalRoom = InternalRoomBase & {
  broadcastOrderedSystemOp: (op: unknown) => void;
  closeAllIfTrashed: (op: unknown) => void;
  handleQaWrite: (request: Request) => Promise<Response>;
  readLedgerEntries: (
    tabId: string,
    want: { elementIds: readonly string[]; vote: boolean },
  ) => Promise<unknown>;
};

// The room ops the worker originates through /mutation: a view-role visitor's comment, an agent
// changeset, a tab rename (docs/specs/024-agents/agent-changesets.md), an agent's form write, and the slides an
// agent appended to the deck (docs/specs/012-collaboration/presentation-mode.md "Slides an agent appends").
const WORKER_MUTATION_KINDS = new Set([
  'el-delta',
  'changeset',
  'tab-meta',
  'document-meta',
  'deck-slides',
]);

/** Answer an internal endpoint, or null when the request is none of them. */
export const answerInternal = createRoomInternal<InternalRoom>({
  mutationKinds: WORKER_MUTATION_KINDS,
  opForTheWire,
  broadcast: (room, op, ordered) =>
    ordered ? room.broadcastOrderedSystemOp(op) : room.broadcastSystemOp(op),
  heard: (room, op) => room.closeAllIfTrashed(op),
  more: async (room, request, url, readBody) => {
    if (request.method === 'POST' && url.pathname === '/qa') {
      return room.handleQaWrite(request);
    }
    // Internal: the entries a whole-tab write's lock reads beside the stored tab (docs/specs/013-workspace/
    // share-roles.md "The collab key"), named by element, whatever their seq or the room's epoch: each person's latest
    // on or off is what the lock needs, however old. Same trust argument as /broadcast.
    if (request.method === 'POST' && url.pathname === '/ledger-entries') {
      const body = (await readBody(request)) as {
        tab?: unknown;
        elements?: unknown;
        vote?: unknown;
      } | null;
      const elements = body?.elements;
      if (
        typeof body?.tab !== 'string' ||
        !Array.isArray(elements) ||
        elements.length > LEDGER_LOCK_ELEMENTS_MAX ||
        !elements.every((id): id is string => typeof id === 'string')
      ) {
        return new Response('bad request', { status: 400 });
      }
      return Response.json(
        await room.readLedgerEntries(body.tab, {
          elementIds: elements,
          vote: body.vote === true,
        }),
      );
    }
    return null;
  },
});
