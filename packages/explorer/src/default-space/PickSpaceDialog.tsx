'use client';

// Where new files go, asked of someone who is out of the space theirs went to, as they make one (liveworkspace/docs/specs/
// 003-accounts/ending-a-space.md "The default space"). Its own chunk, fetched when it is asked.

import { useEffect, useId, useState } from 'react';
import { Button, Dialog, DialogFooter } from '@liveworkspace/ui';
import { Callout } from '@liveworkspace/ui/callout';
import { HeroDialogHeader } from '@liveworkspace/ui/dialog-hero';
import { defaultFoldersHeroArt } from '@liveworkspace/ui/dialog-hero-art/default-folders';
import { SpaceChoices } from '@liveworkspace/ui/space-choices';
import { PERSONAL_SPACE, safestChoice, spaceChoices } from '@liveworkspace/ui/space-choice';
import { isAbort } from '../data/errors';
import { teamErrorMessage, type MyTeams, type TeamsHost } from '../data/teams';
import { SKELETON } from '../ui/classes';

export function PickSpaceDialog({
  host,
  onDone,
}: {
  host: Pick<TeamsHost, 'myTeams' | 'setDefaultSpace'>;
  /** Whether they picked one. */
  onDone: (picked: boolean) => void;
}) {
  const titleId = useId();
  const [mine, setMine] = useState<MyTeams | 'failed' | null>(null);
  const [epoch, setEpoch] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    host.myTeams(controller.signal).then(setMine, (e: unknown) => {
      if (!isAbort(e)) setMine('failed');
    });
    return () => controller.abort();
  }, [host, epoch]);
  const choices = mine && mine !== 'failed' ? spaceChoices(mine) : [];
  const value = picked ?? safestChoice(choices);
  const save = async () => {
    setBusy(true);
    setError(null);
    const result = await host.setDefaultSpace!(value === PERSONAL_SPACE ? null : value);
    if (result.ok) return onDone(true);
    setBusy(false);
    setError(teamErrorMessage(result.error));
  };
  return (
    <Dialog
      open
      onClose={() => onDone(false)}
      titleId={titleId}
      closeOnEscape={!busy}
      beforeClose={() => !busy}
    >
      <HeroDialogHeader
        art={defaultFoldersHeroArt}
        titleId={titleId}
        title="Where Should New Files Go?"
      />
      <div className="flex flex-col gap-4 border-b border-slate-100 px-6 py-4 text-sm leading-relaxed text-slate-600 dark:border-slate-800 dark:text-slate-300">
        <p className="m-0">
          You’re no longer in the space your new files went to. Pick another, and this one is made
          there too. You can change it in Settings, under Profile.
        </p>
        {mine === null ? (
          <div className="flex flex-col gap-2" aria-busy>
            <span className="sr-only" role="status">
              Loading your spaces
            </span>
            <span className={`h-14 w-full ${SKELETON}`} />
            <span className={`h-14 w-full ${SKELETON}`} />
          </div>
        ) : mine === 'failed' ? (
          <Callout
            tone="error"
            role="alert"
            action={{
              label: 'Try Again',
              onSelect: () => {
                setMine(null);
                setEpoch((n) => n + 1);
              },
            }}
          >
            Couldn’t load your spaces.
          </Callout>
        ) : (
          <SpaceChoices
            label="Default Space"
            choices={choices}
            value={value}
            onChange={setPicked}
            disabled={busy}
          />
        )}
        {error ? (
          <Callout tone="error" role="alert">
            {error}
          </Callout>
        ) : null}
      </div>
      <DialogFooter>
        <Button variant="secondary" onClick={() => onDone(false)} disabled={busy}>
          Cancel
        </Button>
        <Button variant="primary" busy={busy} disabled={value === null} onClick={() => void save()}>
          Use This Space
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
