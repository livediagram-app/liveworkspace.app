import { createTabPresenceStack } from '@liveworkspace/workbench/components/chrome/TabPresenceStack';
import type { Participant } from '@/lib/identity';
import { ParticipantAvatar } from '@/components/primitives/ParticipantAvatar';
import { participantBadges } from '@liveworkspace/workbench/lib/collaborator-roster';

// The tab's presence stack, the workbench's (liveworkspace/docs/specs/011-workbench/peer-activity.md "Arriving and
// leaving"), bound to this editor's participant face and badges.
export const TabPresenceStack = createTabPresenceStack<Participant>({
  Avatar: ParticipantAvatar,
  badges: participantBadges,
  // The Receptionist's Following Someone rings it (docs/specs/008-canvas/receptionist.md "The topics").
  tourId: 'presence',
});
