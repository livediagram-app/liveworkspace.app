'use client';

// A space's page with its tabs (liveworkspace/docs/specs/004-index/one-explorer.md "A space's tabs"): the space's
// header, its tabs and the open tab's content under them. A team's is the team's page (TeamPage, with its own header
// and People, Usage and Audit Log), and so is the reader's own space once it is an ordinary one (own-space.md); a My Work
// that isn't yet, and Offline's, are drawn here.

import { lazy, Suspense, type ReactNode } from 'react';
import type { TrashSpace } from '../../drag/drag';
import { myWorkId } from '@liveworkspace/api-schema/my-work';
import { MyWorkIcon } from '../../ui/icons';
// My Work's plan pill loads after the page (site.md "Performance and limits"): it waits on the subscription anyway.
const SpacePlanBadge = lazy(() =>
  import('../../teams/plan-badge').then((m) => ({ default: m.SpacePlanBadge })),
);
import { SIDEBAR_LABELS } from '../../views';
import { BrowserIcon } from '../host';
import { TeamPage } from '../TeamPane';
import { useExplorer } from '../context';
import { useTeams } from '../../teams/context';
import { useExtras } from '../extras';
import { isOwnSpace, MY_WORK_NAME, useSpacesHere } from '@liveworkspace/ui/own-space';
import { LazyDriveSyncPill } from '../../drive/drive-context';
import { filesCountOf, type FilesCountNote, type SpaceTab } from './space';
import { SpaceShell } from './SpaceShell';

export function SpacePage({
  space,
  tab,
  filesCount,
  children,
}: {
  space: TrashSpace;
  tab: SpaceTab;
  /** What the open Files list says of its count (space.ts FilesCountNote): how many once loaded whole, 'none' past
   *  the index's cap, null while it reads; left out where no Files root list is open. */
  filesCount?: FilesCountNote;
  /** The open tab's content. */
  children: ReactNode;
}) {
  const { client } = useExplorer();
  // A count kept for the page wins; else what the list says (reading, or nothing).
  const count = filesCountOf(client, space, filesCount) ?? filesCount;
  const { own } = useSpacesHere();
  if ('team' in space && own?.converted && isOwnSpace({ own }, space.team))
    return (
      <TeamPage teamId={own.id} own={own} tab={tab} filesCount={count}>
        {children}
      </TeamPage>
    );
  if ('team' in space && space.team)
    return (
      <TeamPage teamId={space.team} tab={tab} filesCount={count}>
        {children}
      </TeamPage>
    );
  return (
    <OwnSpacePage space={space} tab={tab} filesCount={count}>
      {children}
    </OwnSpacePage>
  );
}

/** My Work's page or Offline's: its header, Files, Assets (where the host keeps any) and Trash. */
function OwnSpacePage({
  space,
  tab,
  filesCount,
  children,
}: {
  space: TrashSpace;
  tab: SpaceTab;
  filesCount: FilesCountNote;
  children: ReactNode;
}) {
  const offline = 'offline' in space;
  const { viewerId } = useExplorer();
  const { signedIn } = useExtras();
  const members = useTeams().myTeams?.myWork?.members ?? 1;
  return (
    <SpaceShell
      space={space}
      tab={tab}
      filesCount={filesCount}
      title={offline ? SIDEBAR_LABELS.thisBrowser : MY_WORK_NAME}
      titleAfter={
        offline ? null : (
          <>
            <Suspense fallback={null}>
              <SpacePlanBadge teamId={null} />
            </Suspense>
            {/* Beside the plan, while it has a Google Drive sync (drive.md "A space's Sync Enabled pill"). */}
            {viewerId ? <LazyDriveSyncPill space={myWorkId(viewerId)} /> : null}
          </>
        )
      }
      line={
        offline
          ? 'Kept in this browser only'
          : members > 1
            ? `Your space, with ${members} members who can see and edit everything in it`
            : !signedIn
              ? 'Everything you make, kept as a guest.'
              : 'Your personal space, unless you share a pass to open a file'
      }
      icon={offline ? <BrowserIcon /> : <MyWorkIcon />}
      tone={offline ? 'teal' : 'sky'}
    >
      {children}
    </SpaceShell>
  );
}
