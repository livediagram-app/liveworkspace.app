'use client';

// My Work's People tab (liveworkspace/docs/specs/004-index/one-explorer.md "My Work's People", accounts.md "Sharing My
// Work", Work Tracker 2069): a team's People for the person's own space. Until they first add someone it is theirs
// alone, with nothing to read; the first invitation, or turning the join link on, asks Share My Work? first, and only
// their yes makes the record anybody can be added to. A guest's asks them to make an account first. Once the space is an
// ordinary one (own-space.md) its page is any space's (../TeamPane.tsx) and none of this is drawn. Its own chunk (lazy-panes.ts MyWorkPeople).

import { useCallback, useMemo, useRef, useState } from 'react';
import { myWorkId } from '@liveworkspace/api-schema/my-work';
import { Callout } from '@liveworkspace/ui/callout';
import { MY_WORK_NAME } from '@liveworkspace/ui/own-space';
import { teamErrorMessage, type TeamDetails, type TeamMember } from '../../data/teams';
import { useTeams } from '../../teams/context';
import { PeopleTab } from '../../teams/page/PeopleTab';
import { ShareSpaceWarning } from '../../teams/page/ShareSpaceWarning';
import { SignInToAddPeople } from '../../teams/page/SignInToAddPeople';
import { useTeamDetails } from '../../teams/team-details';
import { useTeamActions } from '../../teams/useTeamActions';
import { useToast } from '../../ui/Toasts';
import { useExplorer } from '../context';
import { useExtras } from '../extras';
import { SkeletonRows } from '../EmptyPane';

export function MyWorkPeople() {
  const { viewerId, helpHref, view } = useExplorer();
  const { host, myTeams, myTeamsFailed, retryMyTeams, teamsChanged } = useTeams();
  const toast = useToast();
  // A guest sees who is in it (they are), and is asked to make an account before anyone can be added.
  const { signedIn } = useExtras();
  const guest = !signedIn;
  // Shared on this page, before accounts' list has said so.
  const [sharedHere, setSharedHere] = useState(false);
  const shared = sharedHere || Boolean(myTeams?.myWork);
  const id = myWorkId(viewerId ?? '');
  const [load, reload] = useTeamDetails(shared && viewerId ? id : null);
  const details = useMemo<TeamDetails>(() => {
    if (load.state === 'found')
      return { ...load.details, team: { ...load.details.team, name: MY_WORK_NAME } };
    return onlyMe(id, viewerId);
  }, [load, id, viewerId]);

  // Share My Work?, asked once by whichever control was about to add someone; its answer lets that control go on.
  const answer = useRef<((yes: boolean) => void) | null>(null);
  const [asking, setAsking] = useState(false);
  const beforeAdding = useCallback(
    () =>
      shared
        ? Promise.resolve(true)
        : new Promise<boolean>((resolve) => {
            answer.current?.(false);
            answer.current = resolve;
            setAsking(true);
          }),
    [shared],
  );
  const settle = (yes: boolean) => {
    setAsking(false);
    answer.current?.(yes);
    answer.current = null;
  };
  const share = async () => {
    const result = await host?.shareMyWork?.();
    if (!result?.ok) {
      toast.error(teamErrorMessage(result?.error ?? 'failed'));
      settle(false);
      return;
    }
    setSharedHere(true);
    teamsChanged();
    settle(true);
  };

  const mine = useTeamActions({ details, reload, viewerId, onGone: () => {}, beforeAdding });
  // Nobody owns a guest's space (own-space.md "Guests"), and this page can't tell whether it has been converted: the
  // guest reads as its only admin, as anyone alone in a space does.
  const actions = guest ? { ...mine, isOwner: () => false } : mine;

  if (!guest && !shared && !myTeams) {
    return myTeamsFailed ? (
      <Callout
        tone="error"
        size="md"
        role="alert"
        action={{ label: 'Try Again', onSelect: retryMyTeams }}
      >
        Couldn’t load who is in My Work.
      </Callout>
    ) : (
      <SkeletonRows count={3} />
    );
  }
  // The list on its way. Shared a moment ago on this page, the owner alone stands in, so nothing typed is lost.
  if (!guest && load.state === 'loading' && !sharedHere) return <SkeletonRows count={3} />;
  // It couldn't be read: never shown as the owner alone while others are in it.
  if (shared && load.state !== 'found' && load.state !== 'loading') {
    return (
      <Callout
        tone="error"
        size="md"
        role="alert"
        action={{ label: 'Try Again', onSelect: reload }}
      >
        Couldn’t load who is in My Work.
      </Callout>
    );
  }
  return (
    <>
      <PeopleTab
        details={details}
        actions={actions}
        reload={() => {
          reload();
          retryMyTeams();
        }}
        helpHref={helpHref?.({ kind: 'people' })}
        planOf={null}
        at={view.kind === 'people' ? (view.at ?? null) : null}
        beforeAdding={beforeAdding}
      />
      {actions.dialogs}
      {asking && guest ? <SignInToAddPeople onClose={() => settle(false)} /> : null}
      {asking && !guest ? (
        <ShareSpaceWarning
          space={id}
          name={MY_WORK_NAME}
          myWork
          members={details.members}
          onCancel={() => settle(false)}
          onShare={() => void share()}
        />
      ) : null}
    </>
  );
}

/** My Work while it is only its owner's: they are in it, and there is nothing to ask accounts for. */
function onlyMe(id: string, viewerId: string | null): TeamDetails {
  const me: TeamMember = {
    id: 'me',
    userId: viewerId,
    email: null,
    name: null,
    role: 'admin',
    status: 'joined',
  };
  return {
    team: {
      id,
      name: MY_WORK_NAME,
      organisation: null,
      myRole: 'admin',
      myMemberId: me.id,
    },
    members: [me],
    inviteLink: null,
  };
}
