// The room's internal endpoints (docs/specs/015-api/api.md, Realtime model): the ones every room answers are
// @liveworkspace/api-core's (room-internal.ts); this binds them to this room and adds its own.

import { createRoomInternal, type InternalRoomBase } from '@liveworkspace/api-core/room-internal';
import { opForTheWire } from '@livedesign/design';

/** The room's surface the internal endpoints act on. */
export type InternalRoom = InternalRoomBase & {
  closeAllIfTrashed: (op: unknown) => void;
};

// The room ops the worker originates through /mutation: a view-role visitor's comment, an agent
// changeset, a tab rename (docs/specs/024-agents/agent-changesets.md), a main of the component library as stored
// (docs/specs/009-elements/components.md), an agent's photo page added or duplicated
// (docs/specs/024-agents/pages-for-agents.md "The route").
const WORKER_MUTATION_KINDS = new Set([
  'el-delta',
  'changeset',
  'tab-meta',
  'design-meta',
  'component',
  'photo',
  // An agent's model page added, duplicated or its parts set (docs/specs/032-model/model-pages.md "Agents").
  'model',
]);

/** Answer an internal endpoint, or null when the request is none of them. */
export const answerInternal = createRoomInternal<InternalRoom>({
  mutationKinds: WORKER_MUTATION_KINDS,
  opForTheWire,
  broadcast: (room, op) => room.broadcastSystemOp(op),
  heard: (room, op) => room.closeAllIfTrashed(op),
  more: async () => null,
});
