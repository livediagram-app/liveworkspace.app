'use client';

// Leave Space where it takes more than a yes (liveworkspace/docs/specs/003-accounts/ending-a-space.md): the reader's own
// space, whose files stay with the people in it, or the one their new files go to, which asks for another. Its own chunk.

import { useId, useState } from 'react';
import { Button, Dialog, DialogFooter } from '@liveworkspace/ui';
import { Callout } from '@liveworkspace/ui/callout';
import { HeroDialogHeader } from '@liveworkspace/ui/dialog-hero';
import { confirmHeroArt } from '@liveworkspace/ui/dialog-hero-art/confirm';
import { teamErrorMessage, type SpaceEnding, type TeamResult } from '../../data/teams';
import { useTeams } from '../context';
import { BODY, SpaceSelect, useOtherSpaces } from './parts';

export function LeaveSpaceDialog({
  space,
  alone,
  onClose,
  onLeave,
}: {
  space: { id: string; name: string };
  /** The last one out deletes it: what that says instead (rules.ts removalCopy). Null while others are in it. */
  alone: { message: string; confirm: string } | null;
  onClose: () => void;
  onLeave: (ending: Pick<SpaceEnding, 'defaultSpaceId'>) => Promise<TeamResult<unknown>>;
}) {
  const { myTeams } = useTeams();
  const titleId = useId();
  const { others, isDefault, nextDefault, setNextDefault } = useOtherSpaces(myTeams, space.id);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const send = async () => {
    setBusy(true);
    setError(null);
    const result = await onLeave(isDefault && nextDefault ? { defaultSpaceId: nextDefault } : {});
    if (result.ok) return;
    setBusy(false);
    setError(teamErrorMessage(result.error));
  };
  return (
    <Dialog
      open
      onClose={onClose}
      titleId={titleId}
      closeOnEscape={!busy}
      beforeClose={() => !busy}
    >
      <HeroDialogHeader art={confirmHeroArt} titleId={titleId} title={`Leave ${space.name}?`} />
      <div className={BODY}>
        <p className="m-0">
          {alone ? (
            alone.message
          ) : (
            <>
              You’ll lose access to everything in <bdi>{space.name}</bdi>, in every app. The files
              you made in it stay there, for the people in it. You can be invited back.
            </>
          )}
        </p>
        {isDefault ? (
          <SpaceSelect
            label="New Files Go To"
            choices={others}
            value={nextDefault}
            onChange={setNextDefault}
            disabled={busy}
            data="default"
          />
        ) : null}
        {error ? (
          <Callout tone="error" role="alert">
            {error}
          </Callout>
        ) : null}
      </div>
      <DialogFooter>
        {/* Focus starts here, so an Enter carried over from the menu leaves nothing. */}
        <Button variant="secondary" onClick={onClose} disabled={busy} autoFocus>
          Cancel
        </Button>
        <Button variant="primary" busy={busy} disabled={!myTeams} onClick={() => void send()}>
          {alone?.confirm ?? 'Leave Space'}
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
