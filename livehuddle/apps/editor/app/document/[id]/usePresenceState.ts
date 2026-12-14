import { useState } from 'react';
import type { AgentPresence } from '@livehuddle/api-schema';
import { usePresenceCore } from '@liveworkspace/workbench/hooks/collab/usePresenceState';
import type { RemoteSelection } from '@/lib/presence-rows';
import { AWAY_AFTER_MS, type Participant } from '@/lib/identity';
import { createPeerMotion } from '@/lib/peer-motion';

export type { PresenceClock } from '@liveworkspace/workbench/hooks/collab/usePresenceState';

// The room's presence state (liveworkspace/docs/specs/011-workbench/peer-activity.md "Presence"): the workbench's
// core, typed by this product's participant, agent and selection, with cursors held in this editor's per-frame
// peer-motion store rather than as state, so a peer's pointer re-renders only the cursors.
export function usePresenceState() {
  const core = usePresenceCore<Participant, AgentPresence, RemoteSelection>(AWAY_AFTER_MS);
  const [peerMotion] = useState(createPeerMotion);
  return {
    ...core,
    peerMotion,
    setRemoteCursors: peerMotion.cursors.set,
    setRemoteAvatars: peerMotion.avatars.set,
  };
}
