'use client';

// A saved key in Settings › AI (liveworkspace/docs/specs/003-accounts/ai-keys.md "Settings", "Once saved"): its
// company, its last four characters and when it was added, whether it works now (Check Now), its model, changed in
// place, and Replace Key and Remove Key. Never more of the key than its hint, and a team member never sees that.

import { useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { lucideRefreshCw } from '@liveworkspace/icons/lucide';
import { Button, Select, lucideGlyph } from '@liveworkspace/ui';
import { BUTTON } from '../account-ui';
import { accountErrorMessage, formatAccountDate } from '../errors';
import {
  Callout,
  LINK_AS_BUTTON,
  LINK_BUTTON,
  StatusPill,
  useMinuteClock,
  type HealthRead,
} from './ai-bits';
import { COMPANY, PROVIDER_PAGES, checkedAgo, healthWords } from './ai-words';
import { modelLabel, providerLabel, type AiKeyState, type AiProviderChoice } from './ai-keys';

const RefreshGlyph = /* @__PURE__ */ lucideGlyph(lucideRefreshCw, 14);

/** Where AI answers once the key goes, one line a place, for Remove Key's question. */
export type AfterRemoval = { place: string; then: string }[];

export function SavedKey({
  state,
  providers,
  health,
  onCheck,
  onModel,
  onReplace,
  onRemove,
  after,
  billed,
  error,
}: {
  state: AiKeyState;
  providers: readonly AiProviderChoice[];
  health: HealthRead;
  onCheck: () => void;
  onModel: (model: string) => void;
  onReplace: () => void;
  onRemove: () => Promise<boolean>;
  after: AfterRemoval;
  // Who the company bills: "you", or "the team Design".
  billed: string;
  error: string | null;
}) {
  const teamKey = billed !== 'you';
  const company = COMPANY[state.provider];
  const model = modelLabel(providers, state);
  const provider = providers.find((p) => p.id === state.provider);
  const modelId = useId();
  const now = useMinuteClock(health.kind === 'done');
  const words =
    health.kind === 'done' ? healthWords(health.health.state, state.provider, model) : null;
  const failing = words?.title !== undefined && health.kind === 'done';

  return (
    <div className="space-y-5" data-ai-saved-key="">
      {failing && words ? (
        <Callout
          tone={health.health.state === 'unreachable' ? 'info' : 'warn'}
          role="alert"
          title={words.title}
          data-ai-health-callout={health.health.state}
          actions={
            <>
              {words.fix === 'credit' ? (
                <a
                  href={PROVIDER_PAGES[state.provider].billing}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={LINK_AS_BUTTON}
                >
                  Add Credit in the Console
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
              ) : words.fix === 'replace' ? (
                <button type="button" className={BUTTON.secondary} onClick={onReplace}>
                  Replace Key
                </button>
              ) : null}
              <button type="button" className={BUTTON.secondary} onClick={onCheck}>
                Check Again
              </button>
            </>
          }
        >
          {words.body}
        </Callout>
      ) : null}
      <dl className="grid grid-cols-1 gap-x-6 gap-y-1 sm:grid-cols-[7.5rem_1fr] sm:items-center sm:gap-y-3">
        <Fact term="Company">
          <span className="font-semibold text-slate-900 dark:text-white" data-ai-key-provider="">
            {providerLabel(providers, state.provider)}
          </span>
        </Fact>
        <Fact term="Key">
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1" data-ai-key-state="">
            {state.hint ? (
              <span className="inline-flex items-center gap-1.5 font-mono text-sm text-slate-900 dark:text-white">
                <span aria-hidden className="tracking-[0.15em]">
                  ••••
                </span>
                <span className="sr-only">Key ending </span>
                {state.hint}
              </span>
            ) : (
              <span className="text-sm text-slate-900 dark:text-white">Key set</span>
            )}
            <span className="text-sm text-slate-600 dark:text-slate-400">
              Added {formatAccountDate(state.setAt)}
            </span>
          </span>
        </Fact>
        <Fact term="Health">
          <span className="flex flex-wrap items-center gap-2" aria-live="polite">
            <HealthPill health={health} provider={state} model={model} now={now} />
            <button
              type="button"
              className={LINK_BUTTON}
              disabled={health.kind === 'checking'}
              onClick={onCheck}
            >
              <RefreshGlyph />
              {health.kind === 'done' && words?.title ? 'Check Again' : 'Check Now'}
            </button>
          </span>
        </Fact>
      </dl>
      <div className="flex flex-col gap-1.5">
        <label htmlFor={modelId} className="text-sm font-medium text-slate-700 dark:text-slate-300">
          Model
        </label>
        {provider ? (
          <Select
            id={modelId}
            value={state.model}
            className="w-full sm:w-auto sm:self-start"
            selectClassName="w-full sm:min-w-[15rem]"
            onChange={(event) => {
              if (event.target.value !== state.model) onModel(event.target.value);
            }}
          >
            {provider.models.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </Select>
        ) : (
          <p id={modelId} className="text-sm text-slate-900 dark:text-slate-100">
            {model}
          </p>
        )}
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Saved as you pick it. The next AI answer uses it.
        </p>
      </div>
      {error ? (
        <Callout tone="bad" role="alert" title={accountErrorMessage(error)} data-ai-error="" />
      ) : null}
      <RemoveKey
        company={company}
        after={after}
        onRemove={onRemove}
        teamKey={teamKey}
        lead={
          <button type="button" className={BUTTON.secondary} onClick={onReplace}>
            Replace Key
          </button>
        }
      />
      <p className="text-sm text-slate-600 dark:text-slate-400">
        {company} bills {billed} for what it answers. Each change to{' '}
        {teamKey ? 'the team’s' : 'your'} key is emailed to {teamKey ? 'its admins' : 'you'}.
      </p>
    </div>
  );
}

function Fact({ term, children }: { term: string; children: ReactNode }) {
  return (
    <>
      <dt className="pt-2 text-sm text-slate-600 first:pt-0 sm:pt-0 dark:text-slate-400">{term}</dt>
      <dd className="min-w-0">{children}</dd>
    </>
  );
}

function HealthPill({
  health,
  provider,
  model,
  now,
}: {
  health: HealthRead;
  provider: AiKeyState;
  model: string;
  now: number;
}) {
  if (health.kind === 'none')
    return (
      <StatusPill tone="quiet" data-ai-health="none">
        Not checked yet
      </StatusPill>
    );
  if (health.kind === 'checking')
    return (
      <StatusPill tone="busy" data-ai-health="checking">
        Checking…
      </StatusPill>
    );
  if (health.kind === 'error')
    return (
      <StatusPill tone="quiet" data-ai-health="error">
        {health.error === 'rate_limited' ? 'Too many checks: try in a minute' : 'Couldn’t check'}
      </StatusPill>
    );
  const words = healthWords(health.health.state, provider.provider, model);
  const tone =
    health.health.state === 'working'
      ? 'good'
      : health.health.state === 'unreachable'
        ? 'quiet'
        : 'warn';
  return (
    <StatusPill tone={tone} data-ai-health={health.health.state}>
      {words.pill} · {checkedAgo(health.health.checkedAt, now)}
    </StatusPill>
  );
}

/** Remove Key, asking in place what then answers where (ai-keys.md "Settings"): Remove Now or Keep. The keyboard
 *  follows the question, to Keep (the safe answer) when asked and back to Remove Key when kept. Also drawn on its own
 *  when Built-In AI is picked with a key saved, already asking. */
export function RemoveKey({
  company,
  after,
  onRemove,
  lead,
  asking = false,
  onKeep,
  title,
  teamKey = false,
}: {
  company: string;
  after: AfterRemoval;
  onRemove: () => Promise<boolean>;
  // Drawn before Remove Key while not asking (Replace Key).
  lead?: ReactNode;
  // Open already asking (Built-In AI picked with a key saved).
  asking?: boolean;
  onKeep?: () => void;
  title?: string;
  teamKey?: boolean;
}) {
  const [open, setOpen] = useState(asking);
  const [busy, setBusy] = useState(false);
  const askRef = useRef<HTMLButtonElement>(null);
  const keepRef = useRef<HTMLButtonElement>(null);
  const moved = useRef(false);
  const titleId = useId();
  useLayoutEffect(() => {
    if (!moved.current) return;
    (open ? keepRef : askRef).current?.focus();
  }, [open]);
  const set = (next: boolean) => {
    moved.current = true;
    setOpen(next);
  };

  if (!open)
    return (
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
        {lead}
        <button ref={askRef} type="button" className={BUTTON.danger} onClick={() => set(true)}>
          Remove Key
        </button>
      </div>
    );

  return (
    <div
      role="group"
      aria-labelledby={titleId}
      data-ai-remove=""
      className="rounded-xl border border-rose-200 bg-rose-50/60 p-4 dark:border-rose-400/30 dark:bg-rose-500/10"
    >
      <p id={titleId} className="text-sm font-semibold text-slate-900 dark:text-white">
        {title ?? (teamKey ? `Remove the team’s ${company} key?` : `Remove your ${company} key?`)}
      </p>
      <p className="mt-1 text-sm text-slate-700 dark:text-slate-300">
        Every app stops using it at once. AI then answers from:
      </p>
      <ul className="mt-2 divide-y divide-rose-200/70 rounded-lg bg-white/70 text-sm dark:divide-rose-400/20 dark:bg-slate-900/50">
        {after.map((row) => (
          <li
            key={row.place}
            className="flex flex-col gap-0.5 px-3 py-2 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4"
          >
            <span className="font-medium text-slate-900 dark:text-white">
              <bdi>{row.place}</bdi>
            </span>
            <span className="text-slate-700 dark:text-slate-300">{row.then}</span>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-sm text-slate-700 dark:text-slate-300">
        {teamKey ? 'We’ll email the team’s admins' : 'We’ll email you'} that it was removed. If you
        won’t use it again, revoke it with {company} too: liveworkspace can’t revoke it for you.
      </p>
      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        <Button
          type="button"
          variant="none"
          busy={busy}
          className="inline-flex cursor-pointer items-center justify-center rounded-full bg-rose-700 px-4 py-2 text-sm font-semibold text-white transition-colors duration-micro hover:bg-rose-800 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-rose-500 dark:text-slate-950 dark:hover:bg-rose-400"
          onClick={() => {
            if (busy) return;
            setBusy(true);
            void onRemove().finally(() => setBusy(false));
          }}
        >
          Remove Now
        </Button>
        <button
          ref={keepRef}
          type="button"
          className={BUTTON.secondary}
          onClick={() => {
            if (onKeep) onKeep();
            else set(false);
          }}
        >
          Keep
        </button>
      </div>
    </div>
  );
}
