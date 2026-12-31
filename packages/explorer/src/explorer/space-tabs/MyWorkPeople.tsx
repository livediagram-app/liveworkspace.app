'use client';

// My Work's People tab (liveworkspace/docs/specs/004-index/one-explorer.md "My Work's People", accounts.md "Sharing My
// Work", Work Tracker 2069): a team's People for the person's own space. Until they first add someone it is theirs
// alone, with nothing to read; the first invitation, or turning the join link on, asks Share My Work? first, and only
// their yes makes the record anybody can be added to. Its own chunk (lazy-panes.ts MyWorkPeople).

import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { myWorkId } from '@liveworkspace/api-schema/my-work';
import type { SpaceDashCount } from '@liveworkspace/index-client';
import { Button, Dialog, DialogFooter } from '@liveworkspace/ui';
import { HeroDialogHeader } from '@liveworkspace/ui/dialog-hero';
import { teamInviteHeroArt } from '@liveworkspace/ui/dialog-hero-art/team-invite';
import { Callout } from '@liveworkspace/ui/callout';
import { teamErrorMessage, type TeamDetails, type TeamMember } from '../../data/teams';
import { useTeams } from '../../teams/context';
import { PeopleTab } from '../../teams/page/PeopleTab';
import { spaceAiKeyWords, useSpaceAiKey } from '../../teams/page/SpaceAiKeyNote';
import { placesTaken, useSpacePlaces } from '../../teams/page/SpacePlaces';
import { useTeamDetails } from '../../teams/team-details';
import { useTeamActions } from '../../teams/useTeamActions';
import { useToast } from '../../ui/Toasts';
import { MY_WORK_WILL_SHOW } from '../../dialogs/shows-a-team';
import { SIDEBAR_LABELS } from '../../views';
import { useExplorer } from '../context';
import { SkeletonRows } from '../EmptyPane';
import { useDriveHost, useDriveSync } from '../../drive/drive-context';
import { sharingDriveText } from '../../drive/team-drive-copy';
import { readDashForTabs, remembered, useDashSettled } from '../space-dash/dash-cache';

export function MyWorkPeople() {
  const { viewerId, helpHref, view } = useExplorer();
  const { host, myTeams, myTeamsFailed, retryMyTeams, teamsChanged } = useTeams();
  const toast = useToast();
  // Shared on this page, before accounts' list has said so.
  const [sharedHere, setSharedHere] = useState(false);
  const shared = sharedHere || Boolean(myTeams?.myWork);
  const id = myWorkId(viewerId ?? '');
  const [load, reload] = useTeamDetails(shared && viewerId ? id : null);
  const details = useMemo<TeamDetails>(() => {
    if (load.state === 'found')
      return { ...load.details, team: { ...load.details.team, name: SIDEBAR_LABELS.myWork } };
    return onlyMe(id, viewerId);
  }, [load, id, viewerId]);

  const actions = useTeamActions({ details, reload, viewerId, onGone: () => {} });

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

  if (!shared && !myTeams) {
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
  if (load.state === 'loading' && !sharedHere) return <SkeletonRows count={3} />;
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
      {asking ? (
        <ShareMyWork
          space={id}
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
      name: SIDEBAR_LABELS.myWork,
      organisation: null,
      myRole: 'admin',
      myMemberId: me.id,
    },
    members: [me],
    inviteLink: null,
  };
}

/** What everyone added will see, in the warning's words: how much is in it already, once that is known. */
export function sharedAlready(items: SpaceDashCount | null): string {
  if (!items) return '';
  if (items.count === 0) return ' There’s nothing in it yet.';
  const many = `${items.count.toLocaleString('en-GB')}${items.more ? '+' : ''}`;
  return ` That’s ${many} ${items.count === 1 && !items.more ? 'item' : 'items'} now, and whatever you add later.`;
}

/** Whose Google Drive a space is copied to, or null while it has no sync. The page's marks know most often; asked for as
 *  the warning opens too, so a sync connected since the page was read is never left out of it. */
function useCopiedTo(space: string): { name: string; you: boolean } | null {
  const team = useDriveHost()?.team;
  const marked = useDriveSync()?.spaces.get(space)?.connectedBy ?? null;
  const [asked, setAsked] = useState<{ name: string; you: boolean } | null>(null);
  useEffect(() => {
    let live = true;
    void team?.teamConnection(space).then((answer) => {
      if (live && answer.ok && answer.data.connected) setAsked(answer.data.connectedBy);
    });
    return () => {
      live = false;
    };
  }, [team, space]);
  return asked ?? marked;
}

/** Whether My Work holds files about people (livepeople), which whoever is added will read. */
function useHoldsPeople(client: ReturnType<typeof useExplorer>['client']): boolean {
  const [holds, setHolds] = useState(false);
  useEffect(() => {
    const abort = new AbortController();
    client
      .listItems(
        { view: 'all', team: 'personal', app: 'livepeople', limit: 1 },
        { signal: abort.signal },
      )
      .then((page) => setHolds(page.items.length > 0))
      .catch(() => {});
    return () => abort.abort();
  }, [client]);
  return holds;
}

/** Share My Work? (accounts.md "Sharing My Work"): everything in it was made while it was private, so its owner is told
 *  what sharing it means before anyone can be added. */
function ShareMyWork({
  space,
  members,
  onCancel,
  onShare,
}: {
  space: string;
  members: readonly TeamMember[];
  onCancel: () => void;
  onShare: () => void;
}) {
  const { client } = useExplorer();
  const titleId = useId();
  const [sharing, setSharing] = useState(false);
  // How much is in it: the space's Dashboard answer, already asked for by its tabs on most visits.
  useEffect(() => readDashForTabs(client, null), [client]);
  useDashSettled(client, '');
  const items = remembered(client, '')?.items ?? null;
  const places = useSpacePlaces(null);
  const copiedTo = useCopiedTo(space);
  const people = useHoldsPeople(client);
  const aiKey = useSpaceAiKey(space);
  return (
    // Cancel is the first control, so it holds the focus: an Enter carried over from the address field never agrees.
    <Dialog open onClose={onCancel} titleId={titleId}>
      <HeroDialogHeader art={teamInviteHeroArt} titleId={titleId} title="Share My Work?" />
      <div className="flex flex-col gap-3 border-b border-slate-100 px-6 py-4 text-sm leading-relaxed text-slate-600 dark:border-slate-800 dark:text-slate-300">
        <p className="m-0 font-medium text-slate-900 dark:text-slate-100">
          Everyone you add can see and edit everything in My Work, including what you made while it
          was only yours.{sharedAlready(items)}
        </p>
        {people ? (
          <Callout tone="warning" size="md">
            {MY_WORK_WILL_SHOW}
          </Callout>
        ) : null}
        <p className="m-0">To share only some of it, cancel and put that in a space of its own.</p>
        {copiedTo ? (
          <p className="m-0" data-share-drive="">
            {sharingDriveText(copiedTo)}
          </p>
        ) : null}
        {aiKey ? (
          <p className="m-0" data-share-ai-key="">
            {spaceAiKeyWords(aiKey)}
          </p>
        ) : null}
        {places ? (
          <p className="m-0" data-share-places="">
            {`Free has ${places.limit} places, and you’ve used ${placesTaken(members)}, invitations included.`}
          </p>
        ) : null}
      </div>
      <DialogFooter>
        <Button variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
        <Button
          variant="primary"
          busy={sharing}
          onClick={() => {
            if (sharing) return;
            setSharing(true);
            onShare();
          }}
        >
          Share My Work
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
