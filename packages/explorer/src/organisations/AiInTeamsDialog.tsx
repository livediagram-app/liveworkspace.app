'use client';

// AI in Teams (liveworkspace/docs/specs/003-accounts/organisations.md "AI in Teams", owner 2026-12-13): an
// organisation's admins turn AI off in every one of its teams' work at once. One switch, on by default; off, no AI
// feature shows and no model runs in any of its teams' work, for anyone, and a team joining takes it on.

import { useState } from 'react';
import { Switch } from '@liveworkspace/ui';
import { settingsHeroArt } from '@liveworkspace/ui/dialog-hero-art/settings';
import { useOptionalExplorer } from '../explorer/context';
import { useTeams } from '../teams/context';
import { teamErrorMessage } from '../data/teams';
import { MUTED } from '../ui/classes';
import { SparkleIcon } from '../ui/icons';
import { FormDialog } from './OrganisationDialogs';

export function AiInTeamsDialog({
  organisation,
  onClose,
  onDone,
}: {
  organisation: { id: string; name: string; noAi?: boolean };
  onClose: () => void;
  onDone: () => void;
}) {
  const { host } = useTeams();
  const onWorkspace = useOptionalExplorer()?.onWorkspace;
  const wasOn = organisation.noAi !== true;
  const [on, setOn] = useState(wasOn);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const save = async () => {
    if (!host?.setOrganisationAiOff) return;
    setBusy(true);
    setError(null);
    const result = await host.setOrganisationAiOff(organisation.id, !on);
    setBusy(false);
    if (!result.ok) return setError(teamErrorMessage(result.error));
    onWorkspace?.(on ? 'Organisation.AiOn' : 'Organisation.AiOff');
    onDone();
    onClose();
  };
  return (
    <FormDialog
      art={settingsHeroArt}
      title="AI in Teams"
      subtitle={`Whether anyone can use AI in ${organisation.name}’s teams.`}
      submit={busy ? 'Saving…' : 'Save'}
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
          <SparkleIcon />
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="text-[13.5px] font-semibold text-slate-900 dark:text-slate-100">
            AI in This Organisation’s Teams
          </span>
          <span className={`text-[12.5px] leading-[18px] ${MUTED}`}>
            {on
              ? 'Everyone can use AI in its teams’ work, unless a team’s admins turn it off there.'
              : 'No AI feature shows and no AI runs in any of its teams’ work, for anyone. Each person’s own work is theirs.'}
          </span>
        </span>
        <Switch label="AI in This Organisation’s Teams" checked={on} onChange={setOn} />
      </div>
    </FormDialog>
  );
}
