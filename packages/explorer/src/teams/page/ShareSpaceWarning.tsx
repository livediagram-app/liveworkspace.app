'use client';

// What adding the first other person to a space means, asked before it happens (liveworkspace/docs/specs/003-accounts/
// own-space.md "Nobody owns it", accounts.md "Sharing My Work"): how much is in it already, whose Google Drive it is
// copied to, its AI key and the places it has. The reader's own space's page asks it (useShareWarning.tsx), and My
// Work's People before that space is one (../../explorer/space-tabs/MyWorkPeople.tsx). Its own chunk.

import { useEffect, useId, useState } from 'react';
import type { SpaceDashCount } from '@liveworkspace/index-client';
import { Button, Dialog, DialogFooter } from '@liveworkspace/ui';
import { Callout } from '@liveworkspace/ui/callout';
import { HeroDialogHeader } from '@liveworkspace/ui/dialog-hero';
import { teamInviteHeroArt } from '@liveworkspace/ui/dialog-hero-art/team-invite';
import type { TeamMember } from '../../data/teams';
import { OWN_SPACE_WILL_SHOW } from '../../dialogs/shows-a-team';
import { useDriveHost, useDriveSync } from '../../drive/drive-context';
import { sharingDriveText } from '../../drive/team-drive-copy';
import { useExplorer } from '../../explorer/context';
import { readDashForTabs, remembered, useDashSettled } from '../../explorer/space-dash/dash-cache';
import { spaceAiKeyWords, useSpaceAiKey } from './SpaceAiKeyNote';
import { placesTaken, useSpacePlaces } from './SpacePlaces';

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

/** Whether the reader's own space holds files about people (livemanage), its Archive included, which whoever is added will
 *  read. */
function useHoldsPeople(client: ReturnType<typeof useExplorer>['client']): boolean {
  const [holds, setHolds] = useState(false);
  useEffect(() => {
    const abort = new AbortController();
    for (const view of ['all', 'archived'] as const)
      client
        .listItems(
          { view, team: 'personal', app: 'livemanage', limit: 1 },
          { signal: abort.signal },
        )
        .then((page) => {
          if (page.items.length > 0) setHolds(true);
        })
        .catch(() => {});
    return () => abort.abort();
  }, [client]);
  return holds;
}

/** Everything in the space was made while one person was in it, so whoever adds the first other one is told what that
 *  means before anyone can be added. */
export function ShareSpaceWarning({
  space,
  name,
  myWork = false,
  members,
  onCancel,
  onShare,
}: {
  space: string;
  name: string;
  /** A My Work that isn't an ordinary space yet: it stays its owner's, so nothing is said of who runs it. */
  myWork?: boolean;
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
      <HeroDialogHeader art={teamInviteHeroArt} titleId={titleId} title={`Share ${name}?`} />
      <div className="flex flex-col gap-3 border-b border-slate-100 px-6 py-4 text-sm leading-relaxed text-slate-600 dark:border-slate-800 dark:text-slate-300">
        <p className="m-0 font-medium text-slate-900 dark:text-slate-100">
          {`Everyone you add can see and edit everything in ${name}, including what ${
            myWork ? 'you made while it was only yours' : 'was made while you were alone in it'
          }.${sharedAlready(items)}`}
        </p>
        {people ? (
          <Callout tone="warning" size="md">
            {OWN_SPACE_WILL_SHOW}
          </Callout>
        ) : null}
        <p className="m-0" data-share-browse="">
          They can also browse its Archive and its picture gallery, including pictures no file uses.
        </p>
        {myWork ? null : (
          <p className="m-0" data-share-equally="">
            You share it equally. Nobody owns it: any admin can change what people can do in it, or
            remove them, you included.
          </p>
        )}
        <p className="m-0">To share only some of it, cancel and put that in a space of its own.</p>
        {copiedTo ? (
          <p className="m-0" data-share-drive="">
            {sharingDriveText(copiedTo, name)}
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
          {myWork ? `Share ${name}` : 'Share This Space'}
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
