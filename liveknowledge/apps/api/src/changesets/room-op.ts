import { CHANGESET_RELAY_MAX_BYTES, type ChangesetRoomOp } from '@liveknowledge/api-schema';
import type { ElementOp, Tab } from '@liveknowledge/document';
import {
  changesetRoomOp as sharedRoomOp,
  type ChangesetRoomOpInput,
} from '@liveworkspace/api-core/changesets/room-op';

// The changeset relay payload (docs/specs/024-agents/agent-changesets.md "What the room does").

export { agentKeyFor } from '@liveworkspace/api-core/changesets/room-op';

export const changesetRoomOp = (
  input: ChangesetRoomOpInput<ElementOp, Omit<Tab, 'elements'>>,
): ChangesetRoomOp => sharedRoomOp(input, CHANGESET_RELAY_MAX_BYTES);
