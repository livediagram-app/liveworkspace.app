'use client';

import { useCallback, useState } from 'react';
import { SwitchRow } from '@liveworkspace/ui';
import { setAiOff } from '../../ai-enabled';
import { announceAiKeyChanged } from '../../ai-source/ai-source-model';
import { ErrorNote, Panel } from '../account-ui';
import { accountErrorMessage } from '../errors';
import { useAccountData } from '../useAccountData';
import { providerLabel, teamAiOffPath, type AiKeysAnswer, type AiTeamKey } from './ai-keys';
import { useAccountPanelsHost } from '../host';
import { AiKeyEditor } from './AiKeyEditor';

// Settings › AI (liveworkspace/docs/specs/003-accounts/ai-keys.md "Settings"): the person's own AI key and, for each
// team they admin, the team's, used by every app's AI features in place of built-in AI. A team's members see that it
// has one, never its ending. Drawn in place wherever a signed-in account opens Settings.
export function AiKeyPanel() {
  const [load, refresh] = useAccountData<AiKeysAnswer>('/ai-key');
  // The answer of the last change, until the next read: every change answers the whole state.
  const [changed, setAnswer] = useState<AiKeysAnswer | null>(null);
  // Each change is said to every AI feature's source line on the page, so it reads again with no reload.
  const setChanged = useCallback((next: AiKeysAnswer) => {
    setAnswer(next);
    // No AI follows at once on this page; the event has every other reader here read again.
    if (typeof next.off === 'boolean') setAiOff(next.off);
    announceAiKeyChanged();
  }, []);
  const data = changed ?? (load.state === 'ready' ? load.data : null);

  if (load.state === 'loading' && !data)
    return (
      <div
        aria-busy
        className="h-40 animate-pulse rounded-2xl bg-slate-200/70 motion-reduce:animate-none dark:bg-slate-800/70"
      />
    );
  if (load.state === 'error' && !data)
    return (
      <ErrorNote error={load.error} action={{ label: 'Try Again', onSelect: () => void refresh() }}>
        {accountErrorMessage(load.error)}
      </ErrorNote>
    );
  if (!data) return null;

  return (
    <div className="space-y-6">
      <p className="text-sm text-slate-600 dark:text-slate-400">
        Every app’s AI features use built-in AI, or a key of your own. A team’s key comes before
        yours in that team’s work, and a knowledgebase’s own key before both. Or pick No AI, and no
        app shows you an AI feature.
      </p>
      {!data.available && <ErrorNote>{accountErrorMessage('ai_keys_unavailable')}</ErrorNote>}
      <Panel>
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">Your Key</h2>
        <div className="mt-4">
          <AiKeyEditor
            teamId={null}
            state={data.key}
            providers={data.providers}
            owner="you"
            off={data.off === true}
            onChanged={setChanged}
          />
        </div>
      </Panel>
      {data.teams.length > 0 && (
        <section aria-labelledby="ai-team-keys" className="space-y-3">
          <h2 id="ai-team-keys" className="text-base font-semibold text-slate-900 dark:text-white">
            Your Teams’ Keys
          </h2>
          {data.teams.map((team) => (
            <TeamKey key={team.id} team={team} answer={data} onChanged={setChanged} />
          ))}
        </section>
      )}
    </div>
  );
}

function TeamKey({
  team,
  answer,
  onChanged,
}: {
  team: AiTeamKey;
  answer: AiKeysAnswer;
  onChanged: (next: AiKeysAnswer) => void;
}) {
  const off = team.noAi === true || team.organisationNoAi === true;
  return (
    <Panel>
      <h3 className="font-semibold text-slate-900 dark:text-white">
        <bdi>{team.name}</bdi>
      </h3>
      <TeamAiSwitch team={team} onChanged={onChanged} />
      {off ? null : team.canManage ? (
        <div className="mt-4">
          <AiKeyEditor
            teamId={team.id}
            state={team.key}
            providers={answer.providers}
            owner={`the team ${team.name}`}
            onChanged={onChanged}
          />
        </div>
      ) : (
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400" data-ai-team-member="">
          {team.key
            ? `Uses the team’s ${providerLabel(answer.providers, team.key.provider)} key in the team’s work. Only its admins can change it.`
            : 'No team key: the team’s work uses your key, or built-in AI. Its admins can add one.'}
        </p>
      )}
    </Panel>
  );
}

/** AI in the team's work (ai-keys.md "No AI for a team or an organisation"): its admins' switch, saved at once; held off
 *  by its organisation's, which only that organisation's admins change. A member reads which. */
function TeamAiSwitch({
  team,
  onChanged,
}: {
  team: AiTeamKey;
  onChanged: (next: AiKeysAnswer) => void;
}) {
  const { request } = useAccountPanelsHost();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const byOrganisation = team.organisationNoAi === true;
  const on = !byOrganisation && team.noAi !== true;
  if (!team.canManage) {
    return on ? null : (
      <p className="mt-1 text-sm text-slate-600 dark:text-slate-400" data-ai-team-off="">
        {byOrganisation
          ? 'AI is off in this team’s work: its organisation turned it off in its teams.'
          : 'AI is off in this team’s work. Only its admins can change it.'}
      </p>
    );
  }
  const change = async (next: boolean) => {
    setBusy(true);
    setError(null);
    const result = await request<AiKeysAnswer>(teamAiOffPath(team.id), 'PUT', { off: !next });
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    onChanged(result.data);
  };
  return (
    <div className="mt-3">
      <SwitchRow
        checked={on}
        disabled={busy || byOrganisation}
        onChange={(next) => void change(next)}
        className="py-1"
      >
        <span className="block text-sm font-medium text-slate-900 dark:text-white">
          AI in This Team’s Work
        </span>
        <span className="mt-0.5 block text-sm text-slate-500 dark:text-slate-400">
          {byOrganisation
            ? 'Its organisation turned AI off in its teams. Only that organisation’s admins can turn it back on.'
            : on
              ? 'Everyone in the team can use AI in its work.'
              : 'No AI feature shows in the team’s work, for anyone, and no AI runs there.'}
        </span>
      </SwitchRow>
      {error ? <ErrorNote error={error}>{accountErrorMessage(error)}</ErrorNote> : null}
    </div>
  );
}
