import { CHANGESET_RELAY_MAX_BYTES, type ChangesetRoomOp } from '@livediagram/api-schema';
import type { DiagramSources, ElementOp, Tab } from '@livediagram/document';
import {
  changesetRoomOp as sharedRoomOp,
  type ChangesetRoomOpInput,
} from '@liveworkspace/api-core/changesets/room-op';

// The changeset relay payload (docs/specs/024-agents/agent-changesets.md "What the room does").

export { agentKeyFor } from '@liveworkspace/api-core/changesets/room-op';

type Input = ChangesetRoomOpInput<ElementOp, Omit<Tab, 'elements'>> & {
  /** The tab's sources record when the changeset changed it, null when it cleared it. */
  sources?: DiagramSources | null;
};

export function changesetRoomOp(input: Input): ChangesetRoomOp {
  return {
    ...sharedRoomOp(input, CHANGESET_RELAY_MAX_BYTES),
    ...(input.sources !== undefined ? { sources: input.sources } : {}),
  };
}
