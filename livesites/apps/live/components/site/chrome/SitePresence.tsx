'use client';
// Who is here, at the head of the Share card (docs/specs/004-interface-design/site-editor.md "The chrome"): the
// avatars the tab bar's site tab carried before livesites dropped the bar. A press opens Collaborators, where Follow is.
import { TabPresenceStack } from '@/components/chrome/TabPresenceStack';
import { useOptionalEditorContext } from '@/app/design/[id]/EditorContext';

export function SitePresence() {
  const ctx = useOptionalEditorContext();
  if (!ctx) return null;
  const people = ctx.participantsByTab.get(ctx.activeId) ?? [];
  if (people.length === 0) return null;
  return (
    <span data-site-presence="" className="flex items-center">
      <TabPresenceStack
        participants={people}
        selfId={ctx.selfParticipant.id}
        selfRole={ctx.sessionRole}
        followingId={ctx.followMe.followingId}
        followerCount={ctx.followMe.followerCount}
        onOpenCollaborators={ctx.openCollaborators}
      />
    </span>
  );
}
