'use client';

import { createContext, useContext, type ComponentProps } from 'react';
import { createTabPresenceStack } from '@liveworkspace/workbench/components/chrome/TabPresenceStack';
import type { Participant } from '@/lib/identity';
import { ParticipantAvatar } from '@/components/primitives/ParticipantAvatar';
import { participantBadges } from '@liveworkspace/workbench/lib/collaborator-roster';

// The tab's presence stack, the workbench's (liveworkspace/docs/specs/011-workbench/peer-activity.md "Arriving and
// leaving"), bound to this editor's participant face and badges.
const WorkbenchTabPresenceStack = createTabPresenceStack<Participant>({
  Avatar: ParticipantAvatar,
  badges: participantBadges,
});

/** Who this screen follows and how many follow it (docs/specs/012-collaboration/follow-me-viewport.md), for every
 * stack in the tab bar: the followed person's avatar is ringed, and ours carries the count. */
export const PresenceFollowContext = createContext<{
  followingId: string | null;
  followerCount: number;
}>({ followingId: null, followerCount: 0 });

type StackProps = Omit<
  ComponentProps<typeof WorkbenchTabPresenceStack>,
  'followingId' | 'followerCount'
>;

export function TabPresenceStack(props: StackProps) {
  const { followingId, followerCount } = useContext(PresenceFollowContext);
  return (
    <WorkbenchTabPresenceStack {...props} followingId={followingId} followerCount={followerCount} />
  );
}
