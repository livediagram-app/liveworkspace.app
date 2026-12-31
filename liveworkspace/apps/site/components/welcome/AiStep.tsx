'use client';

// Step 4, Your AI (liveworkspace/docs/specs/003-accounts/onboarding.md "The flow"; ai-keys.md): built-in AI, a key
// for their My Work, or No AI (ai-keys.md "No AI"), saved as the step is left. The key goes out once, in the AI keys flow's own PUT, checked with the provider and sealed there;
// the field is masked text the browser never fills in or offers to keep, and is cleared once sent. Nothing here keeps
// the key: not the page, the onboarding state, telemetry nor an address.
import { ONBOARDING_TELEMETRY } from '@/lib/explorer/telemetry';
import { useEffect, useId, useRef, useState } from 'react';
import { isComposingKey } from '@liveworkspace/ui/composing-key';
import type { AiKeysAnswer } from '@liveworkspace/settings-ui/ai-source';
import {
  aiKeyPath,
  announceAiKeyChanged,
  KeyHelpLinks,
  PROVIDER_NAMES,
  whoCanUse,
} from '@liveworkspace/settings-ui/ai-source';
import { setAiOff } from '@liveworkspace/settings-ui/ai-enabled';
import { accountErrorMessage } from '@liveworkspace/settings-ui/welcome';
import type { SettingsRequest } from '@liveworkspace/settings-ui/request';
import { useArtItems, useContinue, useStep } from './flow-context';
import {
  AlertIcon,
  CardIcon,
  ClockIcon,
  InfinityIcon,
  KeyIcon,
  LockIcon,
  NoAiIcon,
  SparkIcon,
  UsersIcon,
} from './icons';
import { FAINT, INK, MUTED, Pill } from './ui';
import { useOwnSpaceName } from '@liveworkspace/ui/own-space';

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

// The picked choice's panel, tinted in its colour: a badge and name, three points with bold leads, then where to
// change it later. The key form sits under My Work’s Key's points.
const TONES = {
  lime: {
    panel: 'bg-lime-50/80 ring-lime-900/10 dark:bg-lime-400/[0.06] dark:ring-lime-300/15',
    badge:
      'bg-lime-600 text-white shadow-[0_8px_20px_-8px_rgba(77,124,15,0.7)] dark:bg-lime-400 dark:text-lime-950',
    point: 'bg-lime-600/10 text-lime-800 dark:bg-lime-300/10 dark:text-lime-300',
  },
  amber: {
    panel: 'bg-amber-50/80 ring-amber-900/10 dark:bg-amber-400/[0.06] dark:ring-amber-300/15',
    badge:
      'bg-amber-500 text-white shadow-[0_8px_20px_-8px_rgba(180,83,9,0.7)] dark:bg-amber-400 dark:text-amber-950',
    point: 'bg-amber-600/10 text-amber-800 dark:bg-amber-300/10 dark:text-amber-300',
  },
  slate: {
    panel: 'bg-slate-50/90 ring-slate-900/10 dark:bg-white/[0.04] dark:ring-white/10',
    badge:
      'bg-slate-700 text-white shadow-[0_8px_20px_-8px_rgba(15,23,42,0.6)] dark:bg-slate-200 dark:text-slate-900',
    point: 'bg-slate-900/[0.06] text-slate-700 dark:bg-white/10 dark:text-slate-300',
  },
} as const;

type Point = { icon: React.ReactNode; lead: string; body: string };

function Detail({
  tone,
  icon,
  title,
  line,
  points,
  foot,
  children,
}: {
  tone: keyof typeof TONES;
  icon: React.ReactNode;
  title: string;
  line: string;
  points: Point[];
  foot?: React.ReactNode;
  children?: React.ReactNode;
}) {
  const t = TONES[tone];
  return (
    <section
      aria-label={title}
      className={`flex flex-col gap-4 rounded-[22px] p-4 ring-1 lg:h-full lg:p-5 ${t.panel}`}
    >
      <header className="flex items-center gap-3">
        <span
          aria-hidden
          className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${t.badge}`}
        >
          {icon}
        </span>
        <span className="flex min-w-0 flex-col">
          <span className={`text-base font-semibold leading-tight ${INK}`}>{title}</span>
          <span className={`text-[13px] leading-[18px] ${MUTED}`}>{line}</span>
        </span>
      </header>
      <ul className="flex flex-col gap-2.5">
        {points.map((p) => (
          <li key={p.lead} className="flex w-full items-center gap-3">
            <span
              aria-hidden
              className={`flex size-8 shrink-0 items-center justify-center rounded-lg ${t.point}`}
            >
              {p.icon}
            </span>
            <span className={`min-w-0 text-[13px] leading-[18px] ${MUTED}`}>
              <span className={`font-semibold ${INK}`}>{p.lead}</span> · {p.body}
            </span>
          </li>
        ))}
      </ul>
      {children}
      {foot ? (
        <p
          className={`mt-auto border-t border-slate-900/[0.08] pt-3 text-[13px] dark:border-white/10 ${FAINT}`}
        >
          {foot}
        </p>
      ) : null}
    </section>
  );
}

const OWN_POINTS: Point[] = [
  {
    icon: <InfinityIcon size={15} />,
    lead: 'No daily limits',
    body: 'As much as your provider allows.',
  },
  {
    icon: <CardIcon size={15} />,
    lead: 'Billed by them',
    body: 'Anthropic or OpenAI charge you directly.',
  },
  {
    icon: <LockIcon size={15} />,
    lead: 'Checked, then encrypted',
    body: 'Never shown again, even to you.',
  },
];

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
  // A key being checked (Save, or Enter in the field), which Continue waits for rather than leaving its refusal behind.
  const checking = useRef<Promise<boolean> | null>(null);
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
      const held = result.data.myWork?.key;
      if (held) setProvider(held.provider);
      if (result.data.off) setChoice('off');
      else if (held) setChoice('own');
    });
    return () => {
      live = false;
    };
  }, [request]);

  const saved = answer?.myWork?.key ?? null;
  const name = useOwnSpaceName();
  useEffect(() => {
    setArt({ ai: { own: choice === 'own', saved: saved !== null, off: choice === 'off' } });
  }, [setArt, choice, saved]);

  const providers = answer?.providers ?? [];
  const chosen = providers.find((p) => p.id === provider) ?? providers[0];
  const providerName = chosen ? (PROVIDER_NAMES[chosen.id] ?? chosen.label) : 'Your provider';

  const send = (): Promise<boolean> => {
    if (checking.current) return checking.current;
    const run = check().finally(() => {
      checking.current = null;
    });
    checking.current = run;
    return run;
  };
  const check = async (): Promise<boolean> => {
    if (!chosen || !key.trim() || !answer?.myWork) return false;
    setBusy(true);
    setError(null);
    const body = { provider: chosen.id, model: chosen.defaultModel, key: key.trim() };
    // Cleared as it goes: the key lives in the request's body and nowhere else.
    setKey('');
    const result = await request<AiKeysAnswer>(aiKeyPath(answer.myWork.id), 'PUT', body);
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

  // Continue with a key typed saves it first, and with one still being checked waits for the answer; with Built-in, or a
  // key already kept, it just moves on.
  useContinue(async () => {
    if (!(await saveOff(choice === 'off'))) return false;
    const report = () =>
      ONBOARDING_TELEMETRY.pick(
        choice === 'own' ? 'Ai.OwnKey' : choice === 'off' ? 'Ai.Off' : 'Ai.BuiltIn',
      );
    if (choice !== 'own' || saved || !(key.trim() || checking.current)) {
      report();
      return true;
    }
    const ok = await send();
    if (ok) report();
    return ok;
  });

  const unavailable = answer !== null && (!answer.available || !answer.myWork);

  const pick = (next: Choice) => {
    setError(null);
    setChoice(next);
  };
  // The picture's three satellites pick, as the options do.
  useArtItems({
    'built-in': {
      label: 'Choose Built-In AI',
      pressed: choice === 'built-in',
      run: () => pick('built-in'),
    },
    own: { label: `Choose ${name}’s Key`, pressed: choice === 'own', run: () => pick('own') },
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
          title="Built-In AI (Recommended)"
          body="Included with your account. A daily allowance, no key, no bill."
        />
        <Option
          picked={choice === 'own'}
          onPick={() => pick('own')}
          icon={<KeyIcon size={16} className="text-amber-700 dark:text-amber-300" />}
          title={`${name}’s Key`}
          body="Anthropic or OpenAI bills you directly. No daily limit. Your other spaces need their own."
        />
        <Option
          picked={choice === 'off'}
          onPick={() => pick('off')}
          icon={<NoAiIcon size={16} className="text-slate-600 dark:text-slate-300" />}
          title="No AI"
          body="No AI features in any app, and nothing runs AI for you."
        />
      </div>
      <div key={column} className="flex min-w-0 animate-fade-in flex-col">
        {choice === 'built-in' ? (
          <Detail
            tone="lime"
            icon={<SparkIcon size={20} strokeWidth={2.1} />}
            title="Built-In AI"
            line="Ready now, nothing to set up."
            points={[
              {
                icon: <CardIcon size={15} />,
                lead: 'Free with your account',
                body: 'Nothing to pay, no card.',
              },
              {
                icon: <ClockIcon size={15} />,
                lead: 'A daily allowance',
                body: 'Each app has its own daily limit.',
              },
              {
                icon: <KeyIcon size={15} />,
                lead: 'No key to manage',
                body: 'Nothing to copy, keep or renew.',
              },
            ]}
            foot={`Want no limits? Pick ${name}’s Key or subscribe to Pro`}
          >
            {refusalLine}
          </Detail>
        ) : choice === 'off' ? (
          <Detail
            tone="slate"
            icon={<NoAiIcon size={20} strokeWidth={2.1} />}
            title="No AI"
            line="AI stays out of your way, everywhere."
            points={[
              {
                icon: <NoAiIcon size={15} />,
                lead: 'Hidden in every app',
                body: 'Ask AI, Describe and the rest stay out of sight.',
              },
              {
                icon: <LockIcon size={15} />,
                lead: 'Nothing runs AI for you',
                body: 'Not the apps, the API or your assistant.',
              },
              {
                icon: <UsersIcon size={15} />,
                lead: 'Others’ AI is theirs',
                body: 'AI someone uses in a shared item is on them.',
              },
            ]}
            foot="Turn AI back on any time in Settings › AI."
          >
            {refusalLine}
          </Detail>
        ) : (
          <Detail
            tone="amber"
            icon={<KeyIcon size={20} strokeWidth={2.1} />}
            title={`${name}’s Key`}
            line={`Your provider, your bill, for ${name} only.`}
            points={OWN_POINTS}
          >
            {failed ? (
              <p role="alert" className="text-sm font-medium text-red-700 dark:text-red-300">
                Couldn’t reach your AI settings. Built-In AI still works; add a key later in
                Settings › AI.
              </p>
            ) : unavailable ? (
              <p className={`text-sm ${MUTED}`}>
                Keys can’t be kept here just now. Built-In AI still works.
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
                        if (e.key === 'Enter' && !isComposingKey(e)) void send();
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
                {/* Who can use it and who pays, in place before it is saved (ai-keys.md "What adding a key says"). */}
                {chosen ? (
                  <p className={`text-[13px] leading-[18px] ${INK}`} data-ai-who-can-use="">
                    {whoCanUse(chosen.id, answer?.myWork?.shared !== true).title}{' '}
                    {whoCanUse(chosen.id, answer?.myWork?.shared !== true).body}
                  </p>
                ) : null}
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
                  <p
                    id={`${keyId}-hint`}
                    className={`flex items-center gap-2 text-[13px] ${FAINT}`}
                  >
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
          </Detail>
        )}
      </div>
    </div>
  );
}
