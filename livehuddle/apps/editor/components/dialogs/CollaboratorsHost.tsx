'use client';

import dynamic from 'next/dynamic';

import { useEditorContext } from '@/app/document/[id]/EditorContext';
import { useSelectTab } from '@/app/document/[id]/useSelectTab';
import { proOn } from '@liveworkspace/subscription-ui/flag';
import { useCanSendInvites, inviteOne } from '@/lib/meeting/meeting-invites';
import { MEETING_SELF_ID, useMeetingRoster } from '@/lib/meeting/meeting-roster';
import { useMemo } from 'react';
import { mayNudge } from '@/lib/editor-capabilities';

const CollaboratorsDialog = dynamic(
  () => import('@/components/dialogs/CollaboratorsDialog').then((m) => m.CollaboratorsDialog),
  { ssr: false },
);
// The Space's Call Minutes (docs/specs/012-collaboration/call-minutes.md "What people see"): with Pro on, loaded
// with the dialog; with it off, never loaded.
const CallMinutesSection = dynamic(
  () => import('@/components/calls/minutes/CallMinutesSection').then((m) => m.CallMinutesSection),
  { ssr: false },
);

// Mounts the Collaborators modal (docs/specs/012-collaboration/collaborator-enhancements.md) from EditorContext, so EditorView
// only drops <CollaboratorsHost /> in. Going to a tab or starting a follow
// closes the modal: both are "take me there", and the modal would sit over
// exactly what you asked to see.
export function CollaboratorsHost() {
  const {
    collaborators,
    closeCollaborators,
    participantsByTab,
    tabs,
    activeId,
    selfParticipant,
    sessionRole,
    followMe,
    nudges,
    facilitator,
    isOwner,
    imageContext,
  } = useEditorContext();
  const selectTab = useSelectTab();
  // Meetings (docs/specs/012-collaboration/meetings.md): the roster's own id for you is MEETING_SELF_ID. Inviting is a
  // Participant's or an Editor's, as a Nudge is.
  const roster = useMeetingRoster();
  const canSend = useCanSendInvites() && mayNudge(sessionRole);
  const selfId = selfParticipant.id;
  const { inMeeting, invitable } = useMemo(() => {
    const inMeeting = new Set<string>();
    const invitable = new Set<string>();
    for (const p of roster.people) {
      const id = p.id === MEETING_SELF_ID ? selfId : p.id;
      if (p.meeting) inMeeting.add(id);
      else if (!p.self) invitable.add(id);
    }
    return { inMeeting, invitable };
  }, [roster, selfId]);
  if (!collaborators) return null;
  return (
    <CollaboratorsDialog
      participantsByTab={participantsByTab}
      tabs={tabs}
      activeId={activeId}
      selfId={selfParticipant.id}
      selfRole={sessionRole}
      focusId={collaborators.focusId}
      followingId={followMe.followingId}
      onGoToTab={(tabId) => {
        selectTab(tabId);
        closeCollaborators();
      }}
      onFollow={(id) => {
        followMe.startFollowing(id);
        closeCollaborators();
      }}
      onStopFollowing={followMe.stopFollowing}
      onNudge={nudges.canNudge ? nudges.nudge : undefined}
      facilitatorId={facilitator.facilitatorId}
      isFacilitator={facilitator.isFacilitator}
      isOwner={isOwner}
      onMakeFacilitator={facilitator.grantFacilitator}
      onTakeFacilitation={facilitator.claimFacilitator}
      onStepDown={facilitator.releaseFacilitator}
      onClose={closeCollaborators}
      inMeeting={inMeeting}
      invitable={invitable}
      onInviteToMeeting={canSend ? (id) => void inviteOne(id) : undefined}
      below={proOn() ? <CallMinutesSection caller={imageContext ?? null} /> : undefined}
    />
  );
}
