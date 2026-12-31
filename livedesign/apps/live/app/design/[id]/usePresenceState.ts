import type { AgentPresence } from '@livedesign/api-schema';
import { usePresenceState as useSharedPresenceState } from '@liveworkspace/workbench/hooks/collab/usePresenceState';
import type { RemoteSelection } from '@/lib/presence-rows';
import { AWAY_AFTER_MS, type Participant } from '@liveworkspace/workbench/lib/identity';

export type { PresenceClock } from '@liveworkspace/workbench/hooks/collab/usePresenceState';

// The room's presence state (liveworkspace/docs/specs/011-workbench/peer-activity.md "Presence"): the workbench's,
// typed by this product's participant, agent and selection.
export function usePresenceState() {
  return useSharedPresenceState<Participant, AgentPresence, RemoteSelection>(AWAY_AFTER_MS);
}
