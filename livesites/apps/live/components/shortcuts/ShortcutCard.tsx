'use client';

// How a shortcut says its rule's state (docs/specs/013-workspace/automations.md "Shortcuts", "States"): an icon, a few
// words and one thing to press, with Open Rule at the end; never colour alone. The same card in the Publish panel's
// foot, a connected section's From and a section's Visibility.

import { useEffect, useId, useRef, type ReactNode, type Ref } from 'react';
import { Spinner, lucideGlyph } from '@livesites/ui';
import {
  lucideCalendarClock,
  lucideCircleAlert,
  lucideClock,
  lucidePause,
  lucideTriangleAlert,
} from '@liveworkspace/icons/lucide';
import { Switch } from '@liveworkspace/ui';
import { LimitNotice } from '@liveworkspace/subscription-ui';
import type { ShortcutState } from './shortcut-words';
import type { ShortcutRules } from './use-shortcut-rules';

export type CardTone = 'on' | 'quiet' | 'warning' | 'error';
export type CardAction = {
  label: string;
  onSelect: () => void;
  busy?: boolean;
  /** What it opens in the card is showing. */
  expanded?: boolean;
};

const TILE: Readonly<Record<CardTone, string>> = {
  on: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-200',
  quiet: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
  warning: 'bg-amber-100 text-amber-900 dark:bg-amber-500/20 dark:text-amber-200',
  error: 'bg-red-100 text-red-800 dark:bg-red-500/20 dark:text-red-200',
};

const OnGlyph = lucideGlyph(lucideCalendarClock, 16);
const OffGlyph = lucideGlyph(lucideClock, 16);
const PausedGlyph = lucideGlyph(lucidePause, 16);
const StoppedGlyph = lucideGlyph(lucideCircleAlert, 16);
const SpentGlyph = lucideGlyph(lucideTriangleAlert, 16);

const LOOK: Readonly<Record<ShortcutState['kind'], { tone: CardTone; Glyph: typeof OnGlyph }>> = {
  on: { tone: 'on', Glyph: OnGlyph },
  skipped: { tone: 'on', Glyph: OnGlyph },
  off: { tone: 'quiet', Glyph: OffGlyph },
  paused: { tone: 'warning', Glyph: PausedGlyph },
  access: { tone: 'warning', Glyph: PausedGlyph },
  lapsed: { tone: 'warning', Glyph: OffGlyph },
  stopped: { tone: 'error', Glyph: StoppedGlyph },
  spent: { tone: 'warning', Glyph: SpentGlyph },
};

/** A quiet link button, a full tap tall on a touch screen. */
export const SHORTCUT_LINK =
  'relative touch-target cursor-pointer rounded text-xs font-semibold text-cyan-800 underline-offset-2 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-brand-500 aria-disabled:cursor-progress aria-disabled:opacity-60 dark:text-cyan-300';

export function ShortcutLink({ label, onSelect, busy = false, expanded }: CardAction) {
  return (
    <button
      type="button"
      aria-busy={busy || undefined}
      aria-disabled={busy || undefined}
      aria-expanded={expanded}
      onClick={() => {
        if (!busy) onSelect();
      }}
      className={`${SHORTCUT_LINK} inline-flex items-center gap-1.5`}
    >
      {busy ? <Spinner size={11} /> : null}
      {label}
    </button>
  );
}

export function ShortcutCard({
  state,
  title,
  line,
  actions,
  onOpen,
  error,
}: {
  state: ShortcutState['kind'];
  title: string;
  line?: ReactNode;
  actions: readonly CardAction[];
  /** Open Rule, at the end of the row; none for what is no one rule of this site's. */
  onOpen?: () => void;
  error?: string | null;
}) {
  const { tone, Glyph } = LOOK[state];
  // An action that answers is often replaced by another (Turn Off by Turn On): focus goes on to that one rather
  // than being lost with the button that held it.
  const root = useRef<HTMLDivElement>(null);
  const pressed = useRef<string | null>(null);
  const labels = actions.map((a) => a.label).join('|');
  useEffect(() => {
    const was = pressed.current;
    const card = root.current;
    if (!was || !card || labels.split('|').includes(was)) return;
    pressed.current = null;
    const at = document.activeElement;
    if (at && at !== document.body && !at.contains(card)) return;
    card.querySelector<HTMLButtonElement>('button')?.focus();
  }, [labels]);
  return (
    <div ref={root} data-shortcut={state} className="flex items-start gap-3">
      <span
        aria-hidden
        className={`grid size-8 shrink-0 place-items-center rounded-lg ${TILE[tone]}`}
      >
        <Glyph />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-semibold leading-5 text-pretty text-slate-900 dark:text-slate-50">
          {title}
        </p>
        {line ? (
          <p className="text-xs leading-[18px] text-pretty text-slate-600 dark:text-slate-300">
            {line}
          </p>
        ) : null}
        <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-2">
          {actions.map((a) => (
            <ShortcutLink
              key={a.label}
              {...a}
              onSelect={() => {
                pressed.current = a.label;
                a.onSelect();
              }}
            />
          ))}
          {onOpen ? (
            <span className="ml-auto flex">
              <ShortcutLink label="Open Rule" onSelect={onOpen} />
            </span>
          ) : null}
        </div>
        {error ? (
          <p role="alert" className="mt-1.5 text-xs text-red-700 dark:text-red-300">
            {error}
          </p>
        ) : null}
      </div>
    </div>
  );
}

/** The month's runs used, with the upgrade for someone who may take it, and the card's own words where the month isn't
 *  this person's to see. */
export function SpentNotice({
  shortcut,
  title,
  line,
  onOpen,
}: {
  shortcut: Pick<ShortcutRules, 'month' | 'tier'>;
  title: string;
  line: string;
  onOpen: () => void;
}) {
  const { month, tier } = shortcut;
  if (!month || !tier.settled)
    return <ShortcutCard state="spent" title={title} line={line} actions={[]} onOpen={onOpen} />;
  return (
    <LimitNotice
      limitKey="automationRunsPerMonth"
      used={month.used}
      limit={month.limit}
      owner={tier.owner}
      near={false}
      title={title}
      sentence={line}
      secondaryAction={<ShortcutLink label="Open Rule" onSelect={onOpen} />}
    />
  );
}

export const monthSpent = (shortcut: Pick<ShortcutRules, 'month'>): boolean =>
  !!shortcut.month && shortcut.month.used >= shortcut.month.limit;

/** A shortcut's switch: its words and the switch in one row, a press anywhere on it. */
export function ShortcutSwitch({
  label,
  hint,
  checked,
  busy = false,
  disabled = false,
  size = 'sm',
  onChange,
  ref,
}: {
  label: string;
  hint?: ReactNode;
  checked: boolean;
  busy?: boolean;
  disabled?: boolean;
  /** `md` among a section's Visibility switches, which are. */
  size?: 'sm' | 'md';
  onChange: (on: boolean) => void;
  ref?: Ref<HTMLDivElement>;
}) {
  const id = useId();
  return (
    <div>
      <div
        ref={ref}
        className="relative flex min-h-11 items-center justify-between gap-3 sm:min-h-8"
      >
        <span
          id={id}
          className="text-xs font-medium text-pretty text-slate-700 dark:text-slate-200"
        >
          {label}
        </span>
        <Switch
          size={size}
          coversRow
          checked={checked}
          busy={busy}
          disabled={disabled}
          labelledBy={id}
          describedBy={hint ? `${id}-hint` : undefined}
          onChange={onChange}
        />
      </div>
      {hint ? (
        <p id={`${id}-hint`} className="text-xs text-pretty text-slate-600 dark:text-slate-300">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
