'use client';

// The small pieces Settings › AI is built from (liveworkspace/docs/specs/003-accounts/ai-keys.md "Settings"): its status
// pills, its callouts, the radio cards the choices are drawn as, and a saved key's health, read through the check
// route. Shared by every space's key.

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { Chip } from '@liveworkspace/ui';
import { useAccountPanelsHost } from '../host';
import { aiKeyCheckPath, type AiKeyHealth, type AiKeyState } from './ai-keys';

export type PillTone = 'good' | 'busy' | 'warn' | 'bad' | 'quiet' | 'brand';

const PILL_TONES: Readonly<Record<PillTone, { pill: string; dot: string }>> = {
  good: {
    pill: 'bg-emerald-50 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-200',
    dot: 'bg-emerald-500 dark:bg-emerald-400',
  },
  busy: {
    pill: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200',
    dot: 'bg-slate-400 motion-safe:animate-pulse dark:bg-slate-400',
  },
  warn: {
    pill: 'bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-200',
    dot: 'bg-amber-500 dark:bg-amber-400',
  },
  bad: {
    pill: 'bg-rose-50 text-rose-800 dark:bg-rose-500/15 dark:text-rose-200',
    dot: 'bg-rose-500 dark:bg-rose-400',
  },
  quiet: {
    pill: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200',
    dot: 'bg-slate-400 dark:bg-slate-500',
  },
  brand: {
    pill: 'bg-brand-50 text-brand-800 dark:bg-brand-500/15 dark:text-brand-100',
    dot: 'bg-brand-500 dark:bg-brand-300',
  },
};

/** A status pill: a dot in its tone and a few words. */
export function StatusPill({
  tone,
  children,
  ...rest
}: { tone: PillTone; children: ReactNode } & Record<`data-${string}`, string>) {
  const t = PILL_TONES[tone];
  return (
    <Chip
      className={`h-6 gap-1.5 px-2.5 text-xs font-semibold whitespace-nowrap ${t.pill}`}
      icon={<span aria-hidden className={`size-1.5 shrink-0 rounded-full ${t.dot}`} />}
      {...rest}
    >
      {children}
    </Chip>
  );
}

const CALLOUT_TONES = {
  warn: 'border-amber-200 bg-amber-50 dark:border-amber-400/30 dark:bg-amber-500/10',
  bad: 'border-rose-200 bg-rose-50 dark:border-rose-400/30 dark:bg-rose-500/10',
  good: 'border-emerald-200 bg-emerald-50 dark:border-emerald-400/30 dark:bg-emerald-500/10',
  info: 'border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800/60',
} as const;

/** A titled note in a card: what happened and what to do, with its actions under it. */
export function Callout({
  tone,
  title,
  children,
  actions,
  role,
  ...rest
}: {
  tone: keyof typeof CALLOUT_TONES;
  title: ReactNode;
  children?: ReactNode;
  actions?: ReactNode;
  role?: 'alert' | 'status';
} & Record<`data-${string}`, string>) {
  return (
    <div role={role} className={`rounded-xl border px-4 py-3 ${CALLOUT_TONES[tone]}`} {...rest}>
      <p className="text-sm font-semibold text-slate-900 dark:text-white">{title}</p>
      {children ? (
        <div className="mt-1 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
          {children}
        </div>
      ) : null}
      {actions ? <div className="mt-3 flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

/** A quiet text button, for Check Now and Change. */
// `relative`: `touch-target-y` pads through an absolute ::before, which otherwise covers the nearest positioned
// ancestor and takes every tap on it.
export const LINK_BUTTON =
  'relative inline-flex min-h-8 cursor-pointer items-center gap-1 rounded-md px-1.5 text-sm font-semibold text-brand-700 transition-colors duration-micro hover:bg-brand-50 hover:text-brand-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 disabled:cursor-not-allowed disabled:opacity-50 touch-target-y dark:text-brand-200 dark:hover:bg-brand-500/15 dark:hover:text-brand-100';

/** A link styled as the secondary button, for a company's console in a new tab. */
export const LINK_AS_BUTTON =
  'inline-flex min-h-[38px] cursor-pointer items-center justify-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition-colors duration-micro hover:bg-slate-100 dark:border-slate-700 dark:bg-transparent dark:text-slate-200 dark:hover:bg-slate-800';

export type RadioCardOption<V extends string> = {
  value: V;
  label: string;
  description: ReactNode;
  mark: ReactNode;
  // Beside the label: In Use, for the source answering now.
  badge?: ReactNode;
  disabled?: boolean;
  // Opened in place under the card's row while it is picked.
  body?: ReactNode;
};

/** Choices drawn as cards, one radio each (`role="radio"` in a `radiogroup`): arrow keys move and pick, as a radio
 *  group's do; the picked card opens what belongs to it in place under its row. */
export function RadioCards<V extends string>({
  label,
  value,
  options,
  onChange,
  labelledBy,
}: {
  label?: string;
  labelledBy?: string;
  value: V;
  options: readonly RadioCardOption<V>[];
  onChange: (next: V) => void;
}) {
  const refs = useRef(new Map<V, HTMLButtonElement>());
  const enabled = options.filter((o) => !o.disabled);
  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, current: V) => {
    const step =
      event.key === 'ArrowDown' || event.key === 'ArrowRight'
        ? 1
        : event.key === 'ArrowUp' || event.key === 'ArrowLeft'
          ? -1
          : 0;
    if (!step) return;
    event.preventDefault();
    const at = enabled.findIndex((o) => o.value === current);
    const next = enabled[(at + step + enabled.length) % enabled.length];
    if (!next) return;
    refs.current.get(next.value)?.focus();
    onChange(next.value);
  };
  // The picked card takes the tab stop; with none picked (or the picked one off), the first that can be.
  const tabStop = enabled.some((o) => o.value === value) ? value : enabled[0]?.value;
  return (
    <div
      role="radiogroup"
      aria-label={labelledBy ? undefined : label}
      aria-labelledby={labelledBy}
      className="space-y-3"
    >
      {options.map((option) => {
        const picked = option.value === value;
        return (
          <div
            key={option.value}
            data-ai-choice={option.value}
            className={`overflow-hidden rounded-2xl border bg-white transition-colors duration-micro dark:bg-slate-900 ${
              picked
                ? 'border-brand-500 ring-1 ring-brand-500 dark:border-brand-400 dark:ring-brand-400'
                : 'border-slate-200 dark:border-slate-800'
            }`}
          >
            <button
              ref={(node) => {
                if (node) refs.current.set(option.value, node);
                else refs.current.delete(option.value);
              }}
              type="button"
              role="radio"
              aria-checked={picked}
              aria-disabled={option.disabled || undefined}
              tabIndex={option.value === tabStop ? 0 : -1}
              onClick={() => {
                if (!option.disabled && !picked) onChange(option.value);
              }}
              onKeyDown={(event) => onKeyDown(event, option.value)}
              className={`flex w-full items-start gap-3 px-4 py-4 text-left transition-colors duration-micro focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-500 sm:px-5 ${
                option.disabled
                  ? 'cursor-not-allowed opacity-60'
                  : picked
                    ? 'cursor-default'
                    : 'cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/60'
              }`}
            >
              <span
                aria-hidden
                className={`mt-2 size-[18px] shrink-0 rounded-full border-solid ${
                  picked
                    ? 'border-[5px] border-brand-500 bg-white dark:border-brand-400 dark:bg-slate-900'
                    : 'border-[1.5px] border-slate-300 dark:border-slate-600'
                }`}
              />
              {option.mark}
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="text-[15px] font-semibold text-slate-900 dark:text-white">
                    {option.label}
                  </span>
                  {option.badge}
                </span>
                <span className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                  {option.description}
                </span>
              </span>
            </button>
            {picked && option.body ? (
              <div className="border-t border-slate-200 px-4 py-4 sm:px-5 sm:py-5 dark:border-slate-800">
                {option.body}
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

/** What a saved key's health reads as: checking, its last answer, or not yet. */
export type HealthRead =
  | { kind: 'none' }
  | { kind: 'checking' }
  | { kind: 'done'; health: AiKeyHealth }
  | { kind: 'error'; error: string };

// A key's stamp: a change of key or of model is a new thing to check.
const stampOf = (key: AiKeyState | null) => (key ? `${key.setAt}:${key.model}` : null);

/** A saved key's health (ai-keys.md "Checking a saved key"): checked once as it is shown (`auto`), again with
 *  `check`, and set at once by a save, which proved the key itself. */
export function useKeyHealth(spaceId: string, key: AiKeyState | null, auto: boolean) {
  const { request } = useAccountPanelsHost();
  const [read, setRead] = useState<{ stamp: string | null; value: HealthRead }>({
    stamp: null,
    value: { kind: 'none' },
  });
  const stamp = stampOf(key);
  const latest = useRef(0);
  // One call to the check route; only the newest answer applies.
  const ask = useCallback(
    async (at: string) => {
      const mine = ++latest.current;
      const result = await request<{ health: AiKeyHealth }>(aiKeyCheckPath(spaceId), 'POST');
      if (mine !== latest.current) return;
      setRead({
        stamp: at,
        value: result.ok
          ? { kind: 'done', health: result.data.health }
          : { kind: 'error', error: result.error },
      });
    },
    [request, spaceId],
  );
  const check = useCallback(() => {
    if (!stamp) return;
    setRead({ stamp, value: { kind: 'checking' } });
    void ask(stamp);
  }, [ask, stamp]);
  // A save answers that the key works: no second call to the company.
  const markWorking = useCallback((saved: AiKeyState | null, now: number) => {
    latest.current += 1;
    setRead({
      stamp: stampOf(saved),
      value: { kind: 'done', health: { state: 'working', checkedAt: now } },
    });
  }, []);
  const fresh = read.stamp === stamp;
  // Checked once as it is shown, and again for a new key or model; until it answers, it reads as checking.
  const pending = auto && stamp !== null && !fresh;
  useEffect(() => {
    if (pending && stamp) void ask(stamp);
  }, [pending, stamp, ask]);
  useEffect(() => () => void (latest.current += 1), []);
  const health: HealthRead = fresh ? read.value : pending ? { kind: 'checking' } : { kind: 'none' };
  return { health, check, markWorking };
}

/** The clock, a minute at a time, for "checked 3 minutes ago". */
export function useMinuteClock(on: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!on) return;
    const id = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, [on]);
  return now;
}
