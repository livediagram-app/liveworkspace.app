'use client';

// Community Publishing (liveworkspace/docs/specs/003-accounts/organisations.md "Community publishing", owner
// 2026-12-30): an organisation's admins keep every one of its teams' files out of the Community at once. One switch, on
// by default. Everyone else in the organisation sees it as it is, locked. What it can't stop is always said beside it.

import { useState } from 'react';
import { Switch } from '@liveworkspace/ui';
import { settingsHeroArt } from '@liveworkspace/ui/dialog-hero-art/settings';
import { useOptionalExplorer } from '../explorer/context';
import { useTeams } from '../teams/context';
import { teamErrorMessage } from '../data/teams';
import { MUTED } from '../ui/classes';
import { GlobeIcon } from '../ui/icons';
import { FormDialog } from './OrganisationDialogs';

const LABEL = 'Community Publishing in This Organisation’s Teams';

export function CommunityPublishingDialog({
  organisation,
  admin,
  onClose,
  onDone,
}: {
  organisation: { id: string; name: string; communityOff?: boolean };
  /** Whether the reader is one of its admins: only they change it. */
  admin: boolean;
  onClose: () => void;
  onDone: () => void;
}) {
  const { host } = useTeams();
  const onWorkspace = useOptionalExplorer()?.onWorkspace;
  const wasOn = organisation.communityOff !== true;
  const [on, setOn] = useState(wasOn);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const save = async () => {
    if (!admin || !host?.setOrganisationCommunityOff) return;
    setBusy(true);
    setError(null);
    const result = await host.setOrganisationCommunityOff(organisation.id, !on);
    setBusy(false);
    if (!result.ok) return setError(teamErrorMessage(result.error));
    onWorkspace?.(on ? 'Organisation.CommunityOn' : 'Organisation.CommunityOff');
    onDone();
    onClose();
  };
  return (
    <FormDialog
      art={settingsHeroArt}
      title="Community Publishing"
      subtitle={`Whether files in ${organisation.name}’s teams can be in the Community.`}
      submit={admin ? (busy ? 'Saving…' : 'Save') : null}
      busy={busy}
      disabled={on === wasOn}
      error={error}
      onClose={onClose}
      onSubmit={() => void save()}
    >
      <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-700 dark:bg-slate-900/40">
        <span
          aria-hidden
          className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700 ring-1 ring-brand-200 dark:bg-brand-500/15 dark:text-brand-200 dark:ring-brand-500/30"
        >
          <GlobeIcon />
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="text-[13.5px] font-semibold text-slate-900 dark:text-slate-100">
            {LABEL}
          </span>
          <span className={`text-[12.5px] leading-[18px] ${MUTED}`}>
            {on
              ? 'Anyone in a team can publish its files to the Community, where everyone can see and copy them.'
              : 'Nothing can be published from its teams, and what they published is out of the Community until this is turned on again.'}
          </span>
        </span>
        <Switch label={LABEL} checked={on} onChange={setOn} disabled={!admin || busy} />
      </div>
      <p className={`m-0 text-[12.5px] leading-[18px] ${MUTED}`}>
        This covers files in the organisation’s spaces only. Someone can still copy or move a file
        to a space of their own and publish it from there.
      </p>
      {admin ? null : (
        <p className="m-0 text-[12.5px] font-medium leading-[18px] text-slate-700 dark:text-slate-200">
          Only the organisation’s admins can change this.
        </p>
      )}
    </FormDialog>
  );
}
