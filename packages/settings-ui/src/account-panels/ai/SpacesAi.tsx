'use client';

// Keys by Space in Settings › AI (liveworkspace/docs/specs/003-accounts/ai-keys.md "Settings"): My Work and every other
// space the person has joined, the same row for each: what answers them there now, the space's key (its admins add,
// replace and remove it here; a member reads which company, and who to ask), and a team's AI in This Space switch. A
// member never sees the key's ending.

import { useState } from 'react';
import { myWorkOwner } from '@liveworkspace/api-schema/my-work';
import { SwitchRow } from '@liveworkspace/ui';
import { useSpacesHere, type SpacesHere } from '@liveworkspace/ui/own-space';
import { AiMark, type AiMarkKind } from '../../ai-source/marks';
import { BUTTON, ErrorNote } from '../account-ui';
import { accountErrorMessage, formatAccountDate } from '../errors';
import { useAccountPanelsHost } from '../host';
import { Callout, StatusPill, useKeyHealth } from './ai-bits';
import { COMPANY, PROVIDER_PAGES } from './ai-words';
import { KeyOwner } from './KeyOwner';
import {
  modelLabel,
  spacesOf,
  teamAiOffPath,
  type AiKeysAnswer,
  type AiProviderId,
  type AiSpaceKey,
} from './ai-keys';

/** What answers the person in a space now, by the order every server follows (ai-keys.md "Which key is used where"). */
export function spaceAnswer(
  answer: AiKeysAnswer,
  space: AiSpaceKey,
): { mark: AiMarkKind; words: string } {
  if (answer.off === true) return { mark: { kind: 'off' }, words: 'No AI: you turned AI off' };
  if (space.organisationNoAi === true)
    return { mark: { kind: 'off' }, words: 'No AI: its organisation turned it off' };
  if (space.noAi === true)
    return { mark: { kind: 'off' }, words: 'No AI: its admins turned it off' };
  if (space.key && answer.available)
    return {
      mark: { kind: 'key', provider: space.key.provider },
      words: `This space’s ${COMPANY[space.key.provider]} key · ${modelLabel(answer.providers, space.key)}`,
    };
  return { mark: { kind: 'built-in' }, words: 'Built-in AI' };
}

type Health = ReturnType<typeof useKeyHealth>;

export function SpacesAi({
  answer,
  myWorkHealth,
  onChanged,
}: {
  answer: AiKeysAnswer;
  // The person's own space's key's health, which the page's In Use Now card reads too: one check for both.
  myWorkHealth: Health;
  onChanged: (next: AiKeysAnswer) => void;
}) {
  return (
    <section aria-labelledby="ai-by-space" className="space-y-3">
      <div>
        <h2 id="ai-by-space" className="text-base font-semibold text-slate-900 dark:text-white">
          Keys by Space
        </h2>
        <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">
          A key belongs to one space. Everyone in the space uses it, in every app. A space with no
          key uses built-in AI.
        </p>
      </div>
      <ul className="space-y-3">
        {spacesOf(answer).map((space) => {
          const mine = space.id === answer.myWork?.id;
          return (
            <SpaceRow
              key={space.id}
              space={space}
              answer={answer}
              mine={mine}
              shared={mine ? myWorkHealth : null}
              onChanged={onChanged}
            />
          );
        })}
      </ul>
    </section>
  );
}

/** A My Work that isn't an ordinary space yet has no switch: No AI above is its owner's. The person's own says so by
 *  having none in the answer, and somebody else's by accounts' list of the person's spaces. */
function hasSwitch(space: AiSpaceKey, mine: boolean, here: SpacesHere): boolean {
  if (mine) return space.noAi !== undefined;
  const owner = myWorkOwner(space.id);
  return owner === null || (here.members !== null && !here.myWorksOf.has(owner));
}

function SpaceRow({
  space,
  answer,
  mine,
  shared,
  onChanged,
}: {
  space: AiSpaceKey;
  answer: AiKeysAnswer;
  // The person's own space.
  mine: boolean;
  shared: Health | null;
  onChanged: (next: AiKeysAnswer) => void;
}) {
  const [managing, setManaging] = useState(false);
  const [removed, setRemoved] = useState<AiProviderId | null>(null);
  const own = useKeyHealth(space.id, space.key, !shared && managing && answer.available);
  const health = shared ?? own;
  const off = space.noAi === true || space.organisationNoAi === true;
  const now = spaceAnswer(answer, space);
  const here = useSpacesHere();
  const headingId = `ai-space-${space.id}`;

  return (
    <li
      aria-labelledby={headingId}
      data-ai-space={space.id}
      className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <h3 id={headingId} className="min-w-0 font-semibold text-slate-900 dark:text-white">
          <bdi>{space.name}</bdi>
        </h3>
        <StatusPill tone={space.canManage ? 'brand' : 'quiet'}>
          {space.canManage ? 'You’re an Admin' : 'You’re a Member'}
        </StatusPill>
      </div>
      <div
        className="mt-3 flex items-center gap-3 rounded-xl bg-slate-50 px-3 py-2.5 dark:bg-slate-800/60"
        data-ai-space-now=""
      >
        <AiMark mark={now.mark} />
        <p className="min-w-0 text-sm leading-snug">
          <span className="block text-xs font-semibold tracking-wide text-slate-600 uppercase dark:text-slate-400">
            In this space
          </span>
          <span className="block font-medium text-slate-900 dark:text-white">{now.words}</span>
        </p>
      </div>

      {hasSwitch(space, mine, here) ? <SpaceAiSwitch space={space} onChanged={onChanged} /> : null}

      {/* With AI off in the space its admins still reach a saved key, to replace or remove it. */}
      {off && !space.canManage ? null : (
        <div className="mt-4 space-y-4">
          {off ? (
            <p className="text-sm text-slate-600 dark:text-slate-400" data-ai-space-key-unused="">
              {space.key
                ? 'The key isn’t used while AI is off here. You can still replace or remove it.'
                : 'A key added now isn’t used until AI is back on here.'}
            </p>
          ) : null}
          {removed && !space.key ? <RemovedNote provider={removed} /> : null}
          <SpaceKeyPart
            space={space}
            answer={answer}
            mine={mine}
            managing={managing}
            setManaging={(next) => {
              setRemoved(null);
              setManaging(next);
            }}
            onRemoved={(provider) => {
              setManaging(false);
              setRemoved(provider);
            }}
            health={health}
            onChanged={onChanged}
          />
        </div>
      )}
    </li>
  );
}

/** A key just removed here: what answers now, and that only its company can revoke it. */
function RemovedNote({ provider }: { provider: AiProviderId }) {
  return (
    <Callout
      tone="good"
      role="status"
      title="Key removed"
      data-ai-removed=""
      actions={
        <a
          href={PROVIDER_PAGES[provider].console}
          target="_blank"
          rel="noopener noreferrer"
          className="text-sm font-semibold text-slate-900 underline underline-offset-2 hover:decoration-2 dark:text-white"
        >
          Revoke it in the {PROVIDER_PAGES[provider].consoleName}
          <span className="sr-only"> (opens in a new tab)</span>
        </a>
      }
    >
      Every app now uses built-in AI in this space.
    </Callout>
  );
}

function SpaceKeyPart({
  space,
  answer,
  mine,
  managing,
  setManaging,
  onRemoved,
  health,
  onChanged,
}: {
  space: AiSpaceKey;
  answer: AiKeysAnswer;
  mine: boolean;
  managing: boolean;
  setManaging: (next: boolean) => void;
  onRemoved: (provider: AiProviderId) => void;
  health: Health;
  onChanged: (next: AiKeysAnswer) => void;
}) {
  const key = space.key;
  if (!space.canManage)
    return (
      <p className="text-sm text-slate-600 dark:text-slate-400" data-ai-space-member="">
        {key
          ? `This space’s ${COMPANY[key.provider]} key answers everyone in it. Only its admins can change it.`
          : 'No key. Ask one of this space’s admins to add one.'}
      </p>
    );
  if (managing && answer.available)
    return (
      <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
        <div className="mb-4 flex items-center justify-between gap-3">
          <p className="text-sm font-semibold text-slate-900 dark:text-white">
            <bdi>{space.name}</bdi>’s Key
          </p>
          <button type="button" className={BUTTON.secondary} onClick={() => setManaging(false)}>
            Close
          </button>
        </div>
        <KeyOwner
          space={space}
          alone={mine && answer.myWork?.shared === false}
          providers={answer.providers}
          health={health}
          onChanged={onChanged}
          onRemoved={onRemoved}
          onCancelSetup={() => setManaging(false)}
        />
      </div>
    );
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 text-sm">
          {key ? (
            <>
              <p className="font-medium text-slate-900 dark:text-white">
                {COMPANY[key.provider]} key · {modelLabel(answer.providers, key)}
              </p>
              <p className="text-slate-600 dark:text-slate-400" data-ai-key-state="">
                {key.hint ? `Key ending ${key.hint}` : 'Key set'} · Added{' '}
                {formatAccountDate(key.setAt)}
              </p>
            </>
          ) : (
            <p className="text-slate-600 dark:text-slate-400">
              No key. Add one and everyone in this space uses it, billed to the key’s owner.
            </p>
          )}
        </div>
        {answer.available ? (
          <button
            type="button"
            className={BUTTON.secondary}
            aria-label={key ? `Manage ${space.name}’s key` : `Add a key to ${space.name}`}
            onClick={() => setManaging(true)}
          >
            {key ? 'Manage' : 'Add a Key'}
          </button>
        ) : null}
      </div>
      {mine && key ? (
        <p className="text-sm text-slate-600 dark:text-slate-400" data-ai-my-work-only="">
          This key covers <bdi>{space.name}</bdi> only. Each of your other spaces needs its own.
        </p>
      ) : null}
    </div>
  );
}

/** AI in a team's work (ai-keys.md "No AI for a team or an organisation"): its admins' switch, saved at once; held off
 *  by its organisation's, which only that organisation's admins change. A member reads which. */
function SpaceAiSwitch({
  space,
  onChanged,
}: {
  space: AiSpaceKey;
  onChanged: (next: AiKeysAnswer) => void;
}) {
  const { request } = useAccountPanelsHost();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const byOrganisation = space.organisationNoAi === true;
  const on = !byOrganisation && space.noAi !== true;
  if (!space.canManage) {
    return on ? null : (
      <p className="mt-3 text-sm text-slate-600 dark:text-slate-400" data-ai-space-off="">
        {byOrganisation
          ? 'AI is off in this space: its organisation turned it off in its teams.'
          : 'AI is off in this space. Only its admins can change it.'}
      </p>
    );
  }
  const change = async (next: boolean) => {
    setBusy(true);
    setError(null);
    const result = await request<AiKeysAnswer>(teamAiOffPath(space.id), 'PUT', { off: !next });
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
          AI in This Space
        </span>
        <span className="mt-0.5 block text-sm text-slate-600 dark:text-slate-400">
          {byOrganisation
            ? 'Its organisation turned AI off in its teams. Only that organisation’s admins can turn it back on.'
            : on
              ? 'Everyone in the space can use AI in its work.'
              : 'No AI feature shows in this space, for anyone, and no AI runs here.'}
        </span>
      </SwitchRow>
      {error ? <ErrorNote error={error}>{accountErrorMessage(error)}</ErrorNote> : null}
    </div>
  );
}
