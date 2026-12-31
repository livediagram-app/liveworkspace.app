'use client';

// A guest about to add someone (liveworkspace/docs/specs/003-accounts/own-space.md "Guests"): nobody can be let into a
// guest's space, so it asks them to sign in or make an account, and both bring them back to People.

import { useId } from 'react';
import { Button, Dialog, DialogFooter } from '@liveworkspace/ui';
import { HeroDialogHeader } from '@liveworkspace/ui/dialog-hero';
import { teamInviteHeroArt } from '@liveworkspace/ui/dialog-hero-art/team-invite';
import { useExplorer } from '../../explorer/context';
import { useExtras } from '../../explorer/extras';
import { SignInOrUp } from '../../explorer/SignInOrUp';

export function SignInToAddPeople({ onClose }: { onClose: () => void }) {
  const { words } = useExplorer();
  const { signInHref, signUpHref } = useExtras();
  const titleId = useId();
  return (
    <Dialog open onClose={onClose} titleId={titleId}>
      <HeroDialogHeader art={teamInviteHeroArt} titleId={titleId} title="Sign In to Add People" />
      <p className="m-0 border-b border-slate-100 px-6 py-4 text-sm leading-relaxed text-slate-600 dark:border-slate-800 dark:text-slate-300">
        {`Working with other people needs an account. It’s free, your guest ${words.lowerMany} come with you, and you’ll be back here to add them.`}
      </p>
      <DialogFooter>
        <Button variant="secondary" size="sm" onClick={onClose}>
          Cancel
        </Button>
        {signInHref ? <SignInOrUp signInHref={signInHref} signUpHref={signUpHref} /> : null}
      </DialogFooter>
    </Dialog>
  );
}
