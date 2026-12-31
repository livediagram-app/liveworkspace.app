import type { AgentPresence } from '@livesites/api-schema';
import { usePresenceState as useSharedPresenceState } from '@liveworkspace/workbench/hooks/collab/usePresenceState';
import { AWAY_AFTER_MS, type Participant } from '@liveworkspace/workbench/lib/identity';

export type { PresenceClock } from '@liveworkspace/workbench/hooks/collab/usePresenceState';

// The room's presence state (liveworkspace/docs/specs/011-workbench/peer-activity.md "Presence"): the workbench's,
// typed by this product's participant and agent. The room's selections are read by nothing here.
export function usePresenceState() {
  return useSharedPresenceState<Participant, AgentPresence, never>(AWAY_AFTER_MS);
}
