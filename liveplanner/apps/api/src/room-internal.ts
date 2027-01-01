// The room's internal endpoints (docs/specs/015-api/api.md, Realtime model): the ones every room answers are
// @liveworkspace/api-core's (room-internal.ts); this binds them to this room and adds its own.

import { createRoomInternal, type InternalRoomBase } from '@liveworkspace/api-core/room-internal';
import { opForTheWire } from '@liveplanner/project';

/** The room's surface the internal endpoints act on. */
export type InternalRoom = InternalRoomBase & {
  broadcastOrderedSystemOp: (op: unknown) => void;
  // A relayed op that changed a Sheet: the items watching it are told (plan-room/sheet-watchers.ts).
  sheetChanged?: (op: unknown) => void;
};

// The room ops the worker originates through /mutation: a view-role visitor's comment, an agent
// changeset, a tab rename (docs/specs/024-agents/agent-changesets.md).
const WORKER_MUTATION_KINDS = new Set(['el-delta', 'changeset', 'tab-meta', 'project-meta']);

/** Answer an internal endpoint, or null when the request is none of them. */
export const answerInternal = createRoomInternal<InternalRoom>({
  mutationKinds: WORKER_MUTATION_KINDS,
  opForTheWire,
  broadcast: (room, op, ordered) =>
    ordered ? room.broadcastOrderedSystemOp(op) : room.broadcastSystemOp(op),
  heard: (room, op) => room.sheetChanged?.(op),
  more: async () => null,
});
