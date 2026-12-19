'use client';

// Invite by Link (livediagram's TeamInviteLinkDialog; liveworkspace/docs/specs/003-accounts/accounts.md "The join link"): off until an
// admin turns it on; then the link to copy, when it ends, New Link (the old stops working) and Turn Off.

import { Callout } from '@liveworkspace/ui/callout';
import { useEffect, useId, useRef, useState } from 'react';
import { teamErrorMessage, type InviteLink, type TeamResult } from '../data/teams';
import { Button, CopyLinkField } from '@liveworkspace/ui';
import { DAY_MONTH_YEAR } from '@liveworkspace/ui/date-format';
import { HeroDialogHeader } from '@liveworkspace/ui/dialog-hero';
import { teamInviteHeroArt } from '@liveworkspace/ui/dialog-hero-art/team-invite';
import { Dialog, DialogFooter } from '../ui/Dialog';
import { ExplorerHelp } from '../help-articles';

const formatDate = (at: number) => DAY_MONTH_YEAR.format(at);

export function InviteLinkDialog({
  teamName,
  link,
  onReset,
  onClear,
  onClose,
}: {
  teamName: string;
  link: InviteLink | null;
  onReset: () => Promise<TeamResult<unknown>>;
  onClear: () => Promise<TeamResult<unknown>>;
  onClose: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const titleId = useId();
  // Turning the link on or off swaps the buttons: the one pressed goes. The keyboard follows to what took its
  // place (Copy once it's on, Turn On Link once it's off) rather than dropping to the dialog's top.
  const copyRef = useRef<HTMLButtonElement>(null);
  const turnOnRef = useRef<HTMLButtonElement>(null);
  // Set only while a press here is turning the link on or off: a change that fails, or New Link (which leaves it on),
  // clears it, so a later change from elsewhere (another admin, a refresh) never moves the keyboard.
  const changed = useRef(false);
  const on = link !== null;
  useEffect(() => {
    if (!changed.current) return;
    changed.current = false;
    (on ? copyRef : turnOnRef).current?.focus();
  }, [on]);

  async function change(run: () => Promise<TeamResult<unknown>>, turnsOn: boolean) {
    changed.current = turnsOn !== on;
    setBusy(true);
    setError(null);
    const result = await run();
    if (!result.ok) {
      changed.current = false;
      setError(teamErrorMessage(result.error));
    }
    setBusy(false);
  }

  return (
    <Dialog onClose={onClose} ariaLabel="Invite by Link" titleId={titleId} size="md">
      {/* The dialog hero header (dialog-hero-header.md): the team's drawing, the newcomer come in by a link. Its line
          is short, the team's name the part that may run long; off, the body says the whole of it. */}
      <HeroDialogHeader
        art={teamInviteHeroArt}
        titleId={titleId}
        title="Invite by Link"
        subtitle={
          link
            ? `Anyone signed in who opens it joins ${teamName}.`
            : `One link to join ${teamName}, for 7 days.`
        }
        help={<ExplorerHelp article="invites" />}
        onClose={onClose}
      />
      <div className="flex flex-col gap-3 px-6 py-4" data-invite-link={link ? 'on' : 'off'}>
        {link ? (
          <>
            {/* Keyed by the link: New Link's fresh one never shows the old one's Copied. */}
            <CopyLinkField key={link.url} ref={copyRef} value={link.url} linkLabel="Join link" />
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Works until {formatDate(link.expiresAt)}. A new link stops this one working.
            </p>
          </>
        ) : (
          <>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Turn on a link anyone signed in can use to join {teamName} as a member. It works for 7
              days.
            </p>
            <Button
              ref={turnOnRef}
              size="sm"
              busy={busy}
              onClick={() => void change(onReset, true)}
            >
              Turn On Link
            </Button>
          </>
        )}
        {error ? (
          <Callout tone="error" role="alert">
            {error}
          </Callout>
        ) : null}
      </div>
      <DialogFooter>
        {link ? (
          <>
            <Button
              variant="secondary"
              size="sm"
              // Keeps the keyboard while it works (busy-buttons.md): disabled, it dropped to the dialog's top.
              busy={busy}
              onClick={() => void change(onClear, false)}
            >
              Turn Off
            </Button>
            <Button
              variant="secondary"
              size="sm"
              busy={busy}
              onClick={() => void change(onReset, true)}
            >
              New Link
            </Button>
          </>
        ) : null}
        <Button variant="secondary" size="sm" onClick={onClose}>
          Done
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
