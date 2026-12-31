'use client';

// Settings › AI (liveworkspace/docs/specs/003-accounts/ai-keys.md "Settings"): what answers in My Work now and whether it
// works, the person's own choice between AI and No AI, each space's key with its steps in place (SpacesAi.tsx), and four
// plain answers on what a key is. Drawn in place wherever a signed-in account opens Settings.

import { useCallback, useState } from 'react';
import { proOn } from '@liveworkspace/subscription-ui/flag';
import { setAiOff } from '../../ai-enabled';
import { announceAiKeyChanged } from '../../ai-source/ai-source-model';
import { AiMark } from '../../ai-source/marks';
import { ErrorNote } from '../account-ui';
import { accountErrorMessage } from '../errors';
import { useAccountPanelsHost } from '../host';
import { useAccountData } from '../useAccountData';
import { RadioCards, StatusPill, useKeyHealth, type HealthRead, type PillTone } from './ai-bits';
import {
  COMPANY,
  EXPLAINER,
  NO_AI_WORDS,
  PROVIDER_PAGES,
  aiOnWords,
  builtInWords,
  healthWords,
} from './ai-words';
import { SpacesAi } from './SpacesAi';
import {
  AI_OFF_ROUTE,
  modelLabel,
  ownNameIn,
  spacesOf,
  type AiKeyState,
  type AiKeysAnswer,
  type AiProviderId,
} from './ai-keys';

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
  const key = data.available ? (data.myWork?.key ?? null) : null;
  const [error, setError] = useState<string | null>(null);
  const health = useKeyHealth(
    data.myWork?.id ?? '',
    data.myWork?.key ?? null,
    data.available && !off,
  );

  const setOff = async (next: boolean) => {
    setError(null);
    const result = await request<AiKeysAnswer>(AI_OFF_ROUTE, 'PUT', { off: next });
    if (result.ok) onChanged(result.data);
    else setError(result.error);
  };

  const inUseBadge = (
    <StatusPill tone="brand" data-ai-in-use="">
      In Use
    </StatusPill>
  );

  return (
    <div className="space-y-6">
      {!data.available ? <ErrorNote>{accountErrorMessage('ai_keys_unavailable')}</ErrorNote> : null}
      <InUseNow data={data} keyInUse={key} off={off} health={health.health} pro={pro} />
      <section aria-labelledby="ai-for-you" className="space-y-3">
        <h2 id="ai-for-you" className="text-base font-semibold text-slate-900 dark:text-white">
          AI for You
        </h2>
        <RadioCards
          labelledBy="ai-for-you"
          value={off ? 'off' : 'on'}
          onChange={(next) => void setOff(next === 'off')}
          options={[
            {
              value: 'on',
              label: 'Use AI',
              mark: <AiMark mark={{ kind: 'built-in' }} size="md" />,
              description: aiOnWords(pro),
              badge: off ? undefined : inUseBadge,
            },
            {
              value: 'off',
              label: 'No AI',
              mark: <AiMark mark={{ kind: 'off' }} size="md" />,
              description: NO_AI_WORDS,
              badge: off ? inUseBadge : undefined,
              body: (
                <div
                  className="space-y-2 text-sm text-slate-700 dark:text-slate-300"
                  data-ai-off=""
                >
                  <p>
                    No app shows Ask AI, Describe or any other AI feature, and nothing runs AI for
                    you: not the apps, the API or an assistant.
                  </p>
                  <p>
                    The people in your spaces and the people you share with keep their AI, on each
                    space’s key where it has one.
                  </p>
                  <p>Pick Use AI to bring every AI feature back.</p>
                </div>
              ),
            },
          ]}
        />
        {error ? <ErrorNote error={error}>{accountErrorMessage(error)}</ErrorNote> : null}
      </section>
      <SpacesAi answer={data} myWorkHealth={health} onChanged={onChanged} />
      {off || spacesOf(data).some((space) => space.canManage && space.key) ? null : <Explainer />}
    </div>
  );
}

const PILLS: Readonly<Record<string, { tone: PillTone; words: string }>> = {
  working: { tone: 'good', words: 'Working' },
  checking: { tone: 'busy', words: 'Checking' },
  failing: { tone: 'warn', words: 'Not Working' },
  unknown: { tone: 'quiet', words: 'Couldn’t Check' },
  off: { tone: 'quiet', words: 'Off' },
};

/** In Use Now, in the person's own space: what answers this moment, and whether it works. */
function InUseNow({
  data,
  keyInUse,
  off,
  health,
  pro,
}: {
  data: AiKeysAnswer;
  keyInUse: AiKeyState | null;
  off: boolean;
  health: HealthRead;
  pro: boolean;
}) {
  const name = ownNameIn(data);
  let title: string;
  let line: string;
  let pill: keyof typeof PILLS;
  let mark: Parameters<typeof AiMark>[0]['mark'];
  if (off) {
    title = 'No AI';
    line = 'No app shows you an AI feature.';
    pill = 'off';
    mark = { kind: 'off' };
  } else if (keyInUse) {
    const { provider } = keyInUse;
    const model = modelLabel(data.providers, keyInUse);
    const state = health.kind === 'done' ? health.health.state : null;
    const failing = state !== null && state !== 'working' && state !== 'unreachable';
    title = failing ? `${name}’s Key Needs Attention` : `${name}’s Key`;
    line = failing
      ? (healthWords(state, provider, model).title ?? '')
      : `${COMPANY[provider]} · ${model} · No daily limits`;
    pill =
      state === 'working'
        ? 'working'
        : failing
          ? 'failing'
          : state === 'unreachable' || health.kind === 'error'
            ? 'unknown'
            : 'checking';
    mark = failing ? { kind: 'failed' } : { kind: 'key', provider };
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
      data-ai-now={off ? 'off' : keyInUse ? 'key' : 'built-in'}
      className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4 sm:px-5 dark:border-slate-800 dark:bg-slate-900/60"
    >
      <h2
        id="ai-in-use-now"
        className="text-xs font-semibold tracking-wide text-slate-600 uppercase dark:text-slate-400"
      >
        In Use Now, in {name}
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

/** What's an AI Key: four short answers, open to read, never in a dialog. */
function Explainer() {
  return (
    <section
      aria-labelledby="ai-explainer"
      data-ai-explainer=""
      className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900"
    >
      <h2 id="ai-explainer" className="text-base font-semibold text-slate-900 dark:text-white">
        What’s an AI Key?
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
      {[0, 1].map((i) => (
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
