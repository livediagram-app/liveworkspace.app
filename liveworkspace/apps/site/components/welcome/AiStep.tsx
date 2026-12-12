'use client';

// Step 4, Your AI (liveworkspace/docs/specs/003-accounts/onboarding.md "The flow"; ai-keys.md): built-in AI, the
// person's own key, or No AI (ai-keys.md "No AI"), saved as the step is left. The key goes out once, in the AI keys flow's own PUT, checked with the provider and sealed there;
// the field is masked text the browser never fills in or offers to keep, and is cleared once sent. Nothing here keeps
// the key: not the page, the onboarding state, telemetry nor an address.
import { useEffect, useId, useRef, useState } from 'react';
import type { AiKeysAnswer } from '@liveworkspace/settings-ui/ai-source';
import {
  announceAiKeyChanged,
  KeyHelpLinks,
  PROVIDER_NAMES,
} from '@liveworkspace/settings-ui/ai-source';
import { setAiOff } from '@liveworkspace/settings-ui/ai-enabled';
import { accountErrorMessage } from '@liveworkspace/settings-ui/welcome';
import type { SettingsRequest } from '@liveworkspace/settings-ui/request';
import { useArtItems, useContinue, useStep } from './flow-context';
import { AlertIcon, KeyIcon, LockIcon, NoAiIcon, SparkIcon } from './icons';
import { FAINT, INK, MUTED, Pill } from './ui';

type Choice = 'built-in' | 'own' | 'off';

/** What a refused key says: the provider named, and that nothing was kept. */
export function keyRefusal(error: string, provider: string): string {
  if (error === 'key_rejected')
    return `${provider} refused that key. Check you copied all of it. Nothing was saved.`;
  return `${accountErrorMessage(error)} Nothing was saved.`;
}

function Option({
  picked,
  onPick,
  icon,
  title,
  body,
}: {
  picked: boolean;
  onPick: () => void;
  icon: React.ReactNode;
  title: string;
  body: string;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={picked}
      onClick={onPick}
      className={`relative flex min-h-[76px] w-full items-start gap-3 rounded-2xl p-3.5 text-left transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 dark:focus-visible:outline-sky-300 ${
        picked
          ? 'bg-white ring-2 ring-slate-950 dark:bg-white/[0.08] dark:ring-white'
          : 'bg-white/60 ring-1 ring-slate-900/10 hover:bg-white dark:bg-white/[0.03] dark:ring-white/10 dark:hover:bg-white/[0.06]'
      }`}
    >
      <span
        aria-hidden
        className={`mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full ring-2 ${
          picked ? 'ring-slate-950 dark:ring-white' : 'ring-slate-400 dark:ring-slate-500'
        }`}
      >
        {picked ? <span className="size-2.5 rounded-full bg-slate-950 dark:bg-white" /> : null}
      </span>
      <span className="flex min-w-0 flex-col gap-1">
        <span className={`flex items-center gap-2 text-[15px] font-semibold ${INK}`}>
          {icon}
          {title}
        </span>
        <span className={`text-[13px] leading-[18px] ${MUTED}`}>{body}</span>
      </span>
    </button>
  );
}

export function AiStep({ request }: { request: SettingsRequest }) {
  const { setArt, announce } = useStep();
  const keyId = useId();
  const providerId = useId();
  const [answer, setAnswer] = useState<AiKeysAnswer | null>(null);
  const [failed, setFailed] = useState(false);
  const [choice, setChoice] = useState<Choice>('built-in');
  const [provider, setProvider] = useState<string>('anthropic');
  const [key, setKey] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // A refusal comes into view above the phone's fixed bar (its scroll margin clears it), so it is never read half-hidden.
  const refusal = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (error) refusal.current?.scrollIntoView?.({ block: 'nearest' });
  }, [error]);

  useEffect(() => {
    let live = true;
    void request<AiKeysAnswer>('/ai-key').then((result) => {
      if (!live) return;
      if (!result.ok) return setFailed(true);
      setAnswer(result.data);
      if (result.data.key) setProvider(result.data.key.provider);
      if (result.data.off) setChoice('off');
      else if (result.data.key) setChoice('own');
    });
    return () => {
      live = false;
    };
  }, [request]);

  const saved = answer?.key ?? null;
  useEffect(() => {
    setArt({ ai: { own: choice === 'own', saved: saved !== null, off: choice === 'off' } });
  }, [setArt, choice, saved]);

  const providers = answer?.providers ?? [];
  const chosen = providers.find((p) => p.id === provider) ?? providers[0];
  const providerName = chosen ? (PROVIDER_NAMES[chosen.id] ?? chosen.label) : 'Your provider';

  const send = async (): Promise<boolean> => {
    if (!chosen || !key.trim() || busy) return false;
    setBusy(true);
    setError(null);
    const body = { provider: chosen.id, model: chosen.defaultModel, key: key.trim() };
    // Cleared as it goes: the key lives in the request's body and nowhere else.
    setKey('');
    const result = await request<AiKeysAnswer>('/ai-key', 'PUT', body);
    setBusy(false);
    if (!result.ok) {
      const words = keyRefusal(result.error, providerName);
      setError(words);
      announce(words);
      return false;
    }
    setAnswer(result.data);
    announceAiKeyChanged();
    announce(`${providerName} key saved.`);
    return true;
  };

  // No AI is saved as the step is left, and leaving it for another source turns AI back on, so the account matches
  // what is picked. Nothing is sent when it already does, or when the settings could not be read.
  const saveOff = async (off: boolean): Promise<boolean> => {
    if (!answer || (answer.off === true) === off) return true;
    const result = await request<AiKeysAnswer>('/ai-off', 'PUT', { off });
    if (!result.ok) {
      const words = `${accountErrorMessage(result.error)} Try again, or change it later in Settings › AI.`;
      setError(words);
      announce(words);
      return false;
    }
    setAnswer(result.data);
    setAiOff(off);
    announceAiKeyChanged();
    return true;
  };

  // Continue with a key typed saves it first; with Built-in, or a key already kept, it just moves on.
  useContinue(async () => {
    if (!(await saveOff(choice === 'off'))) return false;
    if (choice !== 'own' || saved || !key.trim()) return true;
    return send();
  });

  const unavailable = answer !== null && !answer.available;

  const pick = (next: Choice) => {
    setError(null);
    setChoice(next);
  };
  // The picture's three satellites pick, as the options do.
  useArtItems({
    'built-in': {
      label: 'Choose Built-in AI',
      pressed: choice === 'built-in',
      run: () => pick('built-in'),
    },
    own: { label: 'Choose Your own key', pressed: choice === 'own', run: () => pick('own') },
    off: { label: 'Choose No AI', pressed: choice === 'off', run: () => pick('off') },
  });
  // Which of the right-hand column's states shows: a change cross-fades it while the dock's height eases.
  const column =
    choice === 'built-in' || choice === 'off'
      ? choice
      : failed
        ? 'failed'
        : unavailable
          ? 'unavailable'
          : saved
            ? 'saved'
            : 'form';

  // A refusal to save the choice, under the Built-in and No AI columns (the key form says its own).
  const refusalLine = error ? (
    <p
      ref={refusal}
      role="alert"
      className="flex scroll-mb-40 items-start gap-2 text-sm font-medium text-red-700 dark:text-red-300"
    >
      <AlertIcon size={16} className="mt-0.5 shrink-0" />
      {error}
    </p>
  ) : null;

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] lg:gap-6">
      <div role="radiogroup" aria-label="Which AI" className="flex flex-col gap-2.5">
        <Option
          picked={choice === 'built-in'}
          onPick={() => pick('built-in')}
          icon={<SparkIcon size={16} className="text-lime-700 dark:text-lime-300" />}
          title="Built-in AI"
          body="Included with your account. A daily allowance, no key, no bill."
        />
        <Option
          picked={choice === 'own'}
          onPick={() => pick('own')}
          icon={<KeyIcon size={16} className="text-amber-700 dark:text-amber-300" />}
          title="Your own key"
          body="Anthropic or OpenAI bills you directly. No daily limit. Only you use it."
        />
        <Option
          picked={choice === 'off'}
          onPick={() => pick('off')}
          icon={<NoAiIcon size={16} className="text-slate-600 dark:text-slate-300" />}
          title="No AI"
          body="No AI features in any app, and nothing runs AI for you."
        />
      </div>
      <div key={column} className="flex min-w-0 animate-fade-in flex-col gap-3">
        {choice === 'built-in' ? (
          <>
            <p className={`text-sm leading-relaxed ${MUTED}`}>
              Built-in AI costs you nothing and keeps no key: each app has its own daily limits.
              With your own key the provider bills you and there are no daily limits; the key is
              checked with them, kept encrypted and never shown again. Switch any time in Settings ›
              AI.
            </p>
            {refusalLine}
          </>
        ) : choice === 'off' ? (
          <>
            <p className={`text-sm leading-relaxed ${MUTED}`}>
              Ask AI, Describe and every other AI feature stay out of sight in every app, and
              nothing runs AI for you, through the apps, the API or your assistant. Other people’s
              AI in a shared item is theirs. Turn AI back on any time in Settings › AI.
            </p>
            {refusalLine}
          </>
        ) : failed ? (
          <p role="alert" className="text-sm font-medium text-red-700 dark:text-red-300">
            Couldn’t reach your AI settings. Built-in AI still works; add a key later in Settings ›
            AI.
          </p>
        ) : unavailable ? (
          <p className={`text-sm ${MUTED}`}>
            Keys can’t be kept here just now. Built-in AI still works.
          </p>
        ) : saved ? (
          <div
            role="status"
            className="flex items-center gap-3 rounded-2xl bg-emerald-50 p-3.5 ring-1 ring-emerald-200 dark:bg-emerald-950/50 dark:ring-emerald-800"
          >
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-emerald-700 text-white dark:bg-emerald-600">
              <LockIcon size={16} strokeWidth={2.2} />
            </span>
            <span className="flex min-w-0 flex-col">
              <span className={`text-[15px] font-semibold ${INK}`}>
                {PROVIDER_NAMES[saved.provider] ?? saved.provider} key
                {saved.hint ? ` ending ${saved.hint}` : ''}
              </span>
              <span className={`text-[13px] ${MUTED}`}>
                Checked and saved, encrypted. Never shown again.
              </span>
            </span>
          </div>
        ) : (
          <>
            <div className="flex flex-col gap-2 sm:flex-row">
              <label htmlFor={providerId} className="sr-only">
                Provider
              </label>
              <select
                id={providerId}
                value={chosen?.id ?? ''}
                onChange={(e) => setProvider(e.target.value)}
                disabled={!answer}
                className={`h-12 w-full shrink-0 rounded-[14px] bg-white px-3 text-base font-semibold sm:w-auto ring-1 ring-slate-300 sm:text-sm dark:bg-[#151a24] dark:ring-white/15 ${INK}`}
              >
                {providers.map((p) => (
                  <option key={p.id} value={p.id}>
                    {PROVIDER_NAMES[p.id] ?? p.label}
                  </option>
                ))}
              </select>
              <div className="flex min-w-0 flex-1 flex-col">
                <label htmlFor={keyId} className="sr-only">
                  {providerName} API key
                </label>
                <input
                  id={keyId}
                  // Write-only: masked text, never filled in, offered or saved by the browser, cleared once sent.
                  type="text"
                  autoComplete="off"
                  autoCapitalize="off"
                  autoCorrect="off"
                  spellCheck={false}
                  data-1p-ignore=""
                  data-lpignore="true"
                  maxLength={512}
                  value={key}
                  placeholder={chosen ? `${chosen.keyPrefix}…` : 'API key'}
                  aria-invalid={error ? true : undefined}
                  aria-describedby={`${keyId}-hint`}
                  onChange={(e) => setKey(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.nativeEvent.isComposing) void send();
                  }}
                  className={`h-12 w-full min-w-0 scroll-mb-40 rounded-[14px] bg-white px-3.5 font-mono text-base ring-1 ring-slate-300 [-webkit-text-security:disc] placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-sky-600 sm:text-sm dark:bg-white/[0.06] dark:ring-white/15 dark:placeholder:text-slate-400 dark:focus:ring-sky-300 ${INK} ${error ? 'ring-2 ring-red-600 dark:ring-red-300' : ''}`}
                />
              </div>
              <Pill
                small
                kind="glass"
                busy={busy}
                disabled={!key.trim()}
                onClick={() => void send()}
                className="sm:!h-12"
              >
                {busy ? 'Checking…' : 'Save'}
              </Pill>
            </div>
            {error ? (
              <p
                ref={refusal}
                role="alert"
                className="flex scroll-mb-40 items-start gap-2 text-sm font-medium text-red-700 dark:text-red-300"
              >
                <AlertIcon size={16} className="mt-0.5 shrink-0" />
                {error}
              </p>
            ) : (
              <p id={`${keyId}-hint`} className={`flex items-center gap-2 text-[13px] ${FAINT}`}>
                <LockIcon size={14} className="shrink-0" />
                We check it with {providerName} first, then keep it encrypted.
              </p>
            )}
            <KeyHelpLinks
              provider={chosen?.id ?? provider}
              className={`!text-[13px] ${FAINT}`}
              linkClassName={`font-semibold underline underline-offset-2 hover:decoration-2 ${INK}`}
            />
          </>
        )}
      </div>
    </div>
  );
}
