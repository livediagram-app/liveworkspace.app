import { CHANGESET_RELAY_MAX_BYTES, type ChangesetRoomOp } from '@liveplanner/api-schema';
import type { ElementOp, Tab } from '@liveplanner/project';
import {
  changesetRoomOp as sharedRoomOp,
  type ChangesetRoomOpInput,
} from '@liveworkspace/api-core/changesets/room-op';

// The changeset relay payload (docs/specs/024-agents/agent-changesets.md "What the room does").

export { agentKeyFor } from '@liveworkspace/api-core/changesets/room-op';

type Input = ChangesetRoomOpInput<ElementOp, Omit<Tab, 'elements'>> & {
  dashboard?: Tab['dashboard'];
};

export function changesetRoomOp(input: Input): ChangesetRoomOp {
  return {
    ...sharedRoomOp(input, CHANGESET_RELAY_MAX_BYTES),
    ...(input.dashboard ? { dashboard: input.dashboard } : {}),
  };
}
