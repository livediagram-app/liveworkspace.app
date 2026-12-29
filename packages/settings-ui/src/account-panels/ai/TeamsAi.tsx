'use client';

// Your Teams in Settings › AI (liveworkspace/docs/specs/003-accounts/ai-keys.md "Settings", "Your choice in a team's
// work"): each team the person has joined, what answers them in its work now, the team's key (its admins set it here,
// a member reads which company), the admins' AI in This Team's Work switch, and the person's own choice there: their
// key or built-in AI. A member never sees the team key's ending, and nobody sees another member's choice.

import { useState } from 'react';
import { SegmentedToggle, SwitchRow } from '@liveworkspace/ui';
import { AiMark, type AiMarkKind } from '../../ai-source/marks';
import { BUTTON, ErrorNote } from '../account-ui';
import { accountErrorMessage, formatAccountDate } from '../errors';
import { useAccountPanelsHost } from '../host';
import { StatusPill, useKeyHealth } from './ai-bits';
import { COMPANY } from './ai-words';
import { KeyOwner } from './KeyOwner';
import {
  modelLabel,
  teamAiOffPath,
  teamAiUsePath,
  type AiKeysAnswer,
  type AiTeamKey,
  type AiTeamUse,
} from './ai-keys';

/** What answers the person in a team's work now, by the order every server follows (ai-keys.md "Which key wins"). */
export function teamAnswer(
  answer: AiKeysAnswer,
  team: AiTeamKey,
): { mark: AiMarkKind; words: string } {
  if (answer.off === true) return { mark: { kind: 'off' }, words: 'No AI: you turned AI off' };
  if (team.organisationNoAi === true)
    return { mark: { kind: 'off' }, words: 'No AI: its organisation turned it off' };
  if (team.noAi === true)
    return { mark: { kind: 'off' }, words: 'No AI: its admins turned it off' };
  if (team.key && answer.available)
    return {
      mark: { kind: 'key', provider: team.key.provider },
      words: `The team’s ${COMPANY[team.key.provider]} key · ${modelLabel(answer.providers, team.key)}`,
    };
  if (answer.key && answer.available && team.use !== 'built-in')
    return {
      mark: { kind: 'key', provider: answer.key.provider },
      words: `Your ${COMPANY[answer.key.provider]} key · ${modelLabel(answer.providers, answer.key)}`,
    };
  return {
    mark: { kind: 'built-in' },
    words: team.use === 'built-in' && answer.key ? 'Built-in AI, as you picked' : 'Built-in AI',
  };
}

export function TeamsAi({
  answer,
  onChanged,
}: {
  answer: AiKeysAnswer;
  onChanged: (next: AiKeysAnswer) => void;
}) {
  return (
    <section aria-labelledby="ai-your-teams" className="space-y-3">
      <div>
        <h2 id="ai-your-teams" className="text-base font-semibold text-slate-900 dark:text-white">
          Your Teams
        </h2>
        <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">
          A team’s key comes before yours in that team’s work. Where a team has none, you pick what
          answers you there.
        </p>
      </div>
      <ul className="space-y-3">
        {answer.teams.map((team) => (
          <TeamRow key={team.id} team={team} answer={answer} onChanged={onChanged} />
        ))}
      </ul>
    </section>
  );
}

function TeamRow({
  team,
  answer,
  onChanged,
}: {
  team: AiTeamKey;
  answer: AiKeysAnswer;
  onChanged: (next: AiKeysAnswer) => void;
}) {
  const [managing, setManaging] = useState(false);
  const health = useKeyHealth(team.id, team.key, managing && answer.available);
  const off = team.noAi === true || team.organisationNoAi === true;
  const now = teamAnswer(answer, team);
  const headingId = `ai-team-${team.id}`;

  return (
    <li
      aria-labelledby={headingId}
      data-ai-team={team.id}
      className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <h3 id={headingId} className="min-w-0 font-semibold text-slate-900 dark:text-white">
          <bdi>{team.name}</bdi>
        </h3>
        <StatusPill tone={team.canManage ? 'brand' : 'quiet'}>
          {team.canManage ? 'You’re an Admin' : 'You’re a Member'}
        </StatusPill>
      </div>
      <div
        className="mt-3 flex items-center gap-3 rounded-xl bg-slate-50 px-3 py-2.5 dark:bg-slate-800/60"
        data-ai-team-now=""
      >
        <AiMark mark={now.mark} />
        <p className="min-w-0 text-sm leading-snug">
          <span className="block text-xs font-semibold tracking-wide text-slate-600 uppercase dark:text-slate-400">
            In this team’s work
          </span>
          <span className="block font-medium text-slate-900 dark:text-white">{now.words}</span>
        </p>
      </div>

      <TeamAiSwitch team={team} onChanged={onChanged} />

      {/* With AI off in the team's work its admins still reach a saved key, to replace or remove it. */}
      {off && !team.canManage ? null : (
        <div className="mt-4 space-y-4">
          {off ? (
            <p className="text-sm text-slate-600 dark:text-slate-400" data-ai-team-key-unused="">
              {team.key
                ? 'The team’s key isn’t used while AI is off in its work. You can still replace or remove it.'
                : 'A key added now isn’t used until AI is back on in the team’s work.'}
            </p>
          ) : null}
          <TeamKeyPart
            team={team}
            answer={answer}
            managing={managing}
            setManaging={setManaging}
            health={health}
            onChanged={onChanged}
          />
          {off || answer.off === true ? null : (
            <YourChoice team={team} answer={answer} onChanged={onChanged} />
          )}
        </div>
      )}
    </li>
  );
}

function TeamKeyPart({
  team,
  answer,
  managing,
  setManaging,
  health,
  onChanged,
}: {
  team: AiTeamKey;
  answer: AiKeysAnswer;
  managing: boolean;
  setManaging: (next: boolean) => void;
  health: ReturnType<typeof useKeyHealth>;
  onChanged: (next: AiKeysAnswer) => void;
}) {
  const key = team.key;
  if (!team.canManage)
    return (
      <p className="text-sm text-slate-600 dark:text-slate-400" data-ai-team-member="">
        {key
          ? `The team’s ${COMPANY[key.provider]} key answers everyone in its work. Only its admins can change it.`
          : 'No team key. Its admins can add one.'}
      </p>
    );
  if (managing && answer.available)
    return (
      <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
        <div className="mb-4 flex items-center justify-between gap-3">
          <p className="text-sm font-semibold text-slate-900 dark:text-white">The Team’s Key</p>
          <button type="button" className={BUTTON.secondary} onClick={() => setManaging(false)}>
            Close
          </button>
        </div>
        <KeyOwner
          teamId={team.id}
          teamName={team.name}
          state={key}
          providers={answer.providers}
          health={health}
          after={[{ place: `${team.name}’s work`, then: 'Each member’s own key, or built-in AI' }]}
          onChanged={onChanged}
          onCancelSetup={() => setManaging(false)}
        />
      </div>
    );
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0 text-sm">
        {key ? (
          <>
            <p className="font-medium text-slate-900 dark:text-white">
              The team’s {COMPANY[key.provider]} key · {modelLabel(answer.providers, key)}
            </p>
            <p className="text-slate-600 dark:text-slate-400" data-ai-key-state="">
              {key.hint ? `Key ending ${key.hint}` : 'Key set'} · Added{' '}
              {formatAccountDate(key.setAt)}
            </p>
          </>
        ) : (
          <p className="text-slate-600 dark:text-slate-400">
            No team key. Add one and the team’s work uses it for everyone, billed to the team.
          </p>
        )}
      </div>
      {answer.available ? (
        <button type="button" className={BUTTON.secondary} onClick={() => setManaging(true)}>
          {key ? 'Manage' : 'Add a Team Key'}
        </button>
      ) : null}
    </div>
  );
}

const USE_OPTIONS = [
  {
    value: 'own',
    label: 'My Own Key',
    description: 'Your own key answers you in this team’s work, where the team has none.',
  },
  {
    value: 'built-in',
    label: 'Built-In AI',
    description:
      'Built-in AI answers you in this team’s work, and your own key is left unused there.',
  },
] as const;

/** The person's own choice in the team's work, saved as it is picked (ai-keys.md "Your choice in a team's work"). */
function YourChoice({
  team,
  answer,
  onChanged,
}: {
  team: AiTeamKey;
  answer: AiKeysAnswer;
  onChanged: (next: AiKeysAnswer) => void;
}) {
  const { request } = useAccountPanelsHost();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const value: AiTeamUse = team.use ?? 'own';
  const change = async (next: AiTeamUse) => {
    if (next === value || busy) return;
    setBusy(true);
    setError(null);
    const result = await request<AiKeysAnswer>(teamAiUsePath(team.id), 'PUT', { use: next });
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    onChanged(result.data);
  };
  const note = team.key
    ? 'The team’s key is used here, whatever you pick. Your pick applies if its admins remove it.'
    : !answer.key
      ? 'You have no key of your own yet, so built-in AI answers either way.'
      : value === 'own'
        ? `Your ${COMPANY[answer.key.provider]} key answers you here, billed to you.`
        : 'Built-in AI answers you here. Your key stays saved for your own work and other teams.';
  return (
    <div
      className="space-y-2 border-t border-slate-200 pt-4 dark:border-slate-800"
      data-ai-team-use={value}
    >
      <p className="text-sm font-medium text-slate-900 dark:text-white">Your Choice Here</p>
      <SegmentedToggle
        label="In this team’s work, use"
        className="w-fit max-w-full"
        value={value}
        options={USE_OPTIONS}
        onChange={(next) => void change(next)}
      />
      <p className="text-sm text-slate-600 dark:text-slate-400">{note}</p>
      {error ? <ErrorNote error={error}>{accountErrorMessage(error)}</ErrorNote> : null}
    </div>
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
      <p className="mt-3 text-sm text-slate-600 dark:text-slate-400" data-ai-team-off="">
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
        <span className="mt-0.5 block text-sm text-slate-600 dark:text-slate-400">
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
