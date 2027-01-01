// The room's internal endpoints (docs/specs/015-api/api.md, Realtime model): the ones every room answers are
// @liveworkspace/api-core's (room-internal.ts); this binds them to this room and adds its own.

import { createRoomInternal, type InternalRoomBase } from '@liveworkspace/api-core/room-internal';
import { opForTheWire } from '@livesites/design';

/** The room's surface the internal endpoints act on. */
export type InternalRoom = InternalRoomBase & {
  closeAllIfTrashed: (op: unknown) => void;
};

// The room ops the worker originates through /mutation: a view-role visitor's comment, an agent
// changeset, a tab rename (docs/specs/024-agents/agent-changesets.md), a main of the component library as stored
// (docs/specs/009-elements/components.md), and the bare host a Participant's first comment on a site's section made
// (docs/specs/030-site/section-comments.md "Starting a thread"), an element add ahead of its comment's el-delta.
const WORKER_MUTATION_KINDS = new Set([
  'el',
  'el-delta',
  'changeset',
  'tab-meta',
  'site-meta',
  'component',
]);

/** Answer an internal endpoint, or null when the request is none of them. */
export const answerInternal = createRoomInternal<InternalRoom>({
  mutationKinds: WORKER_MUTATION_KINDS,
  opForTheWire,
  broadcast: (room, op) => room.broadcastSystemOp(op),
  heard: (room, op) => room.closeAllIfTrashed(op),
  more: async () => null,
});
