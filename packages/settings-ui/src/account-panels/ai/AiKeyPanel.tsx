'use client';

// Settings › AI (liveworkspace/docs/specs/003-accounts/ai-keys.md "Settings"; Work Tracker 2033, design A: one page,
// steps in place). From the top: what answers the person's own work now and whether it works, the three choices as
// cards (Built-In AI, Your Own Key with its set-up steps or its saved key, No AI), four plain answers on what your own
// key is, and each team the person has joined. Drawn in place wherever a signed-in account opens Settings.

import { useCallback, useState } from 'react';
import { proOn } from '@liveworkspace/subscription-ui/flag';
import { setAiOff } from '../../ai-enabled';
import { announceAiKeyChanged } from '../../ai-source/ai-source-model';
import { AiMark } from '../../ai-source/marks';
import { ErrorNote } from '../account-ui';
import { accountErrorMessage } from '../errors';
import { useAccountPanelsHost } from '../host';
import { useAccountData } from '../useAccountData';
import {
  Callout,
  RadioCards,
  StatusPill,
  useKeyHealth,
  type HealthRead,
  type PillTone,
} from './ai-bits';
import {
  COMPANY,
  EXPLAINER,
  NO_AI_WORDS,
  PROVIDER_PAGES,
  builtInWords,
  healthWords,
  ownKeyWords,
} from './ai-words';
import { KeyOwner } from './KeyOwner';
import { RemoveKey, type AfterRemoval } from './SavedKey';
import { TeamsAi } from './TeamsAi';
import {
  AI_OFF_ROUTE,
  aiKeyPath,
  modelLabel,
  type AiKeyState,
  type AiKeysAnswer,
  type AiProviderId,
} from './ai-keys';

type Source = 'built-in' | 'key' | 'off';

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

  if (load.state === 'loading' && !data) return <Loading />;
  if (load.state === 'error' && !data)
    return (
      <ErrorNote error={load.error} action={{ label: 'Try Again', onSelect: () => void refresh() }}>
        {accountErrorMessage(load.error)}
      </ErrorNote>
    );
  if (!data) return null;
  return <Loaded data={data} onChanged={setChanged} />;
}

function Loaded({
  data,
  onChanged,
}: {
  data: AiKeysAnswer;
  onChanged: (next: AiKeysAnswer) => void;
}) {
  const { request } = useAccountPanelsHost();
  const pro = proOn();
  const off = data.off === true;
  const key = data.available ? data.key : null;
  // What answers the person's own work now: a saved key is always used while AI is on.
  const inUse: Source = off ? 'off' : key ? 'key' : 'built-in';
  // A card picked that is not in use yet: Your Own Key while it is set up, or Built-In AI asking to remove the key.
  const [picked, setPicked] = useState<Source | null>(null);
  const shown: Source = picked ?? inUse;
  const [error, setError] = useState<string | null>(null);
  const [removed, setRemoved] = useState<AiProviderId | null>(null);
  const health = useKeyHealth(null, key, data.available && !off);

  const setOff = async (next: boolean): Promise<boolean> => {
    setError(null);
    const result = await request<AiKeysAnswer>(AI_OFF_ROUTE, 'PUT', { off: next });
    if (!result.ok) {
      setError(result.error);
      return false;
    }
    onChanged(result.data);
    return true;
  };

  const pick = async (next: Source) => {
    setError(null);
    setRemoved(null);
    if (next === 'off') {
      if (await setOff(true)) setPicked(null);
      return;
    }
    // Leaving No AI turns AI back on before the picked card opens.
    if (inUse === 'off' && !(await setOff(false))) return;
    setPicked(next === (data.key && data.available ? 'key' : 'built-in') ? null : next);
  };

  const removeOwn = async (): Promise<boolean> => {
    setError(null);
    const result = await request<AiKeysAnswer>(aiKeyPath(null), 'DELETE');
    if (!result.ok) {
      setError(result.error);
      return false;
    }
    const provider = data.key?.provider ?? null;
    onChanged(result.data);
    setPicked(null);
    setRemoved(provider);
    return true;
  };

  const after = afterRemoval(data, pro);
  const builtIn = builtInWords(pro);
  const inUseBadge = (
    <StatusPill tone="brand" data-ai-in-use="">
      In Use
    </StatusPill>
  );

  return (
    <div className="space-y-6">
      {!data.available ? <ErrorNote>{accountErrorMessage('ai_keys_unavailable')}</ErrorNote> : null}
      <InUseNow data={data} inUse={inUse} health={health.health} pro={pro} />
      {removed ? (
        <Callout
          tone="good"
          role="status"
          title="Key removed"
          data-ai-removed=""
          actions={
            <a
              href={PROVIDER_PAGES[removed].console}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm font-semibold text-slate-900 underline underline-offset-2 hover:decoration-2 dark:text-white"
            >
              Revoke it in the {PROVIDER_PAGES[removed].consoleName}
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          }
        >
          Every app now uses built-in AI for you.
          {keptTeamKeys(data)}
        </Callout>
      ) : null}
      <section aria-labelledby="ai-which" className="space-y-3">
        <h2 id="ai-which" className="text-base font-semibold text-slate-900 dark:text-white">
          Which AI Do You Want?
        </h2>
        <RadioCards
          value={shown}
          onChange={(next) => void pick(next)}
          options={[
            {
              value: 'built-in',
              label: 'Built-In AI',
              mark: <AiMark mark={{ kind: 'built-in' }} size="md" />,
              description: builtIn.choice,
              badge: inUse === 'built-in' ? inUseBadge : undefined,
              body:
                shown === 'built-in' && key ? (
                  <RemoveKey
                    asking
                    company={COMPANY[key.provider]}
                    title={`Remove your ${COMPANY[key.provider]} key to use built-in AI?`}
                    after={after}
                    onRemove={removeOwn}
                    onKeep={() => setPicked(null)}
                  />
                ) : undefined,
            },
            {
              value: 'key',
              label: 'Your Own Key',
              mark: (
                <AiMark
                  mark={{ kind: 'key', provider: data.key?.provider ?? 'anthropic' }}
                  size="md"
                />
              ),
              description: ownKeyWords(pro),
              badge: inUse === 'key' ? inUseBadge : undefined,
              disabled: !data.available,
              body:
                shown === 'key' && data.available ? (
                  <KeyOwner
                    teamId={null}
                    teamName={null}
                    state={key}
                    providers={data.providers}
                    health={health}
                    after={after}
                    onChanged={(next) => {
                      setRemoved(null);
                      onChanged(next);
                      if (next.key) setPicked(null);
                    }}
                    onRemoved={(provider) => {
                      setPicked(null);
                      setRemoved(provider);
                    }}
                  />
                ) : undefined,
            },
            {
              value: 'off',
              label: 'No AI',
              mark: <AiMark mark={{ kind: 'off' }} size="md" />,
              description: NO_AI_WORDS,
              badge: inUse === 'off' ? inUseBadge : undefined,
              body:
                shown === 'off' ? (
                  <div
                    className="space-y-2 text-sm text-slate-700 dark:text-slate-300"
                    data-ai-off=""
                  >
                    <p>
                      No app shows Ask AI, Describe or any other AI feature, and nothing runs AI for
                      you: not the apps, the API or an assistant. A key you keep stays saved,
                      unused.
                    </p>
                    <p>Your teams and the people you share with keep their AI.</p>
                    <p>Pick Built-In AI or Your Own Key to bring every AI feature back.</p>
                  </div>
                ) : undefined,
            },
          ]}
        />
        {error ? <ErrorNote error={error}>{accountErrorMessage(error)}</ErrorNote> : null}
      </section>
      {!data.key && !off ? <Explainer /> : null}
      {data.teams.length > 0 ? <TeamsAi answer={data} onChanged={onChanged} /> : null}
    </div>
  );
}

/** What answers the person's own work and each team's once their key goes. */
function afterRemoval(data: AiKeysAnswer, pro: boolean): AfterRemoval {
  return [
    {
      place: 'Your own work',
      then: pro ? 'Built-in AI, spending your AI credits' : 'Built-in AI',
    },
    ...data.teams.map((team) => ({
      place: `${team.name}’s work`,
      then:
        team.noAi || team.organisationNoAi
          ? 'No AI: it’s turned off there'
          : team.key
            ? `Still the team’s ${COMPANY[team.key.provider]} key`
            : team.use === 'built-in'
              ? 'Built-in AI, as you picked'
              : 'Built-in AI: the team has no key',
    })),
  ];
}

/** " Design's work still uses the team's key." for the teams whose key is untouched. */
function keptTeamKeys(data: AiKeysAnswer): string {
  const names = data.teams
    .filter((t) => t.key && !t.noAi && !t.organisationNoAi)
    .map((t) => `${t.name}’s`);
  if (names.length === 0) return '';
  const list =
    names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
  return ` ${list} work still uses the team’s key.`;
}

const PILLS: Readonly<Record<string, { tone: PillTone; words: string }>> = {
  working: { tone: 'good', words: 'Working' },
  checking: { tone: 'busy', words: 'Checking' },
  failing: { tone: 'warn', words: 'Not Working' },
  unknown: { tone: 'quiet', words: 'Couldn’t Check' },
  off: { tone: 'quiet', words: 'Off' },
};

/** In Use Now, in Your Own Work: what answers this moment, and whether it works. */
function InUseNow({
  data,
  inUse,
  health,
  pro,
}: {
  data: AiKeysAnswer;
  inUse: Source;
  health: HealthRead;
  pro: boolean;
}) {
  const key: AiKeyState | null = data.key;
  let title: string;
  let line: string;
  let pill: keyof typeof PILLS;
  let mark: Parameters<typeof AiMark>[0]['mark'];
  if (inUse === 'off') {
    title = 'No AI';
    line = 'No app shows you an AI feature.';
    pill = 'off';
    mark = { kind: 'off' };
  } else if (inUse === 'key' && key) {
    const model = modelLabel(data.providers, key);
    const state = health.kind === 'done' ? health.health.state : null;
    const failing = state !== null && state !== 'working' && state !== 'unreachable';
    title = failing ? 'Your Key Needs Attention' : 'Your Key';
    line = failing
      ? (healthWords(state, key.provider, model).title ?? '')
      : `${COMPANY[key.provider]} · ${model} · No daily limits`;
    pill =
      state === 'working'
        ? 'working'
        : failing
          ? 'failing'
          : state === 'unreachable' || health.kind === 'error'
            ? 'unknown'
            : 'checking';
    mark = failing ? { kind: 'failed' } : { kind: 'key', provider: key.provider };
  } else {
    title = 'Built-In AI';
    line = builtInWords(pro).inUse;
    pill = 'working';
    mark = { kind: 'built-in' };
  }
  const p = PILLS[pill]!;
  return (
    <section
      aria-labelledby="ai-in-use-now"
      data-ai-now={inUse}
      className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4 sm:px-5 dark:border-slate-800 dark:bg-slate-900/60"
    >
      <h2
        id="ai-in-use-now"
        className="text-xs font-semibold tracking-wide text-slate-600 uppercase dark:text-slate-400"
      >
        In Use Now, in Your Own Work
      </h2>
      <div className="mt-2.5 flex items-center gap-3">
        <AiMark mark={mark} size="lg" />
        <div className="min-w-0 flex-1">
          <p className="text-base font-bold text-slate-900 dark:text-white" data-ai-now-title="">
            {title}
          </p>
          <p className="text-sm leading-snug text-slate-600 dark:text-slate-400">{line}</p>
        </div>
        <StatusPill tone={p.tone} data-ai-now-pill={pill}>
          {p.words}
        </StatusPill>
      </div>
    </section>
  );
}

/** What's Your Own Key: four short answers, open to read, never in a dialog. */
function Explainer() {
  return (
    <section
      aria-labelledby="ai-explainer"
      data-ai-explainer=""
      className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900"
    >
      <h2 id="ai-explainer" className="text-base font-semibold text-slate-900 dark:text-white">
        What’s Your Own Key?
      </h2>
      <dl className="mt-4 grid gap-5 sm:grid-cols-2">
        {EXPLAINER.map((item) => (
          <div key={item.q}>
            <dt className="text-sm font-semibold text-slate-900 dark:text-white">{item.q}</dt>
            <dd className="mt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              {item.a}
              {'links' in item ? <ProviderLinks kind={item.links} /> : null}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function ProviderLinks({ kind }: { kind: 'pricing' | 'data' }) {
  const ids: AiProviderId[] = ['anthropic', 'openai'];
  return (
    <span className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1">
      {ids.map((id) => (
        <a
          key={id}
          href={PROVIDER_PAGES[id][kind]}
          target="_blank"
          rel="noopener noreferrer"
          className="font-semibold text-slate-900 underline underline-offset-2 hover:decoration-2 dark:text-white"
        >
          {kind === 'pricing' ? `${COMPANY[id]} prices` : `What ${COMPANY[id]} keeps`}
          <span className="sr-only"> (opens in a new tab)</span>
        </a>
      ))}
    </span>
  );
}

/** The page's first read: its shape, quietly, so nothing jumps when it lands. */
function Loading() {
  const bar = 'animate-pulse rounded motion-reduce:animate-none bg-slate-200 dark:bg-slate-800';
  return (
    <div role="status" aria-busy="true" className="space-y-6">
      <span className="sr-only">Loading AI settings…</span>
      <div className="h-[92px] rounded-2xl border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-900/60" />
      <div className={`h-4 w-44 ${bar}`} />
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className="flex items-start gap-3 rounded-2xl border border-slate-200 p-4 dark:border-slate-800"
        >
          <div className={`size-9 rounded-[10px] ${bar}`} />
          <div className="flex-1 space-y-2">
            <div className={`h-3.5 w-28 ${bar}`} />
            <div className={`h-3 w-4/5 ${bar}`} />
          </div>
        </div>
      ))}
    </div>
  );
}
