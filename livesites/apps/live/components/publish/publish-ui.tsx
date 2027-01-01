'use client';

// The Publish panel's small shared parts: a section's heading, a state's dot and chip, a row's icon button, and
// Reveal, which grows in and folds away whatever appears and goes.
import { useEffect, useState, type ReactNode } from 'react';
import { Tooltip } from '@livesites/ui';

export function PanelHeading({
  id,
  children,
  aside,
}: {
  id: string;
  children: ReactNode;
  /** Beside the heading: the Pro badge. */
  aside?: ReactNode;
}) {
  const heading = (
    <h3
      id={id}
      className="text-xs font-semibold uppercase tracking-[0.05em] text-slate-500 dark:text-slate-400"
    >
      {children}
    </h3>
  );
  if (!aside) return heading;
  return (
    <div className="flex h-5 items-center gap-2">
      {heading}
      {aside}
    </div>
  );
}

export type ChipTone = 'live' | 'pending' | 'idle' | 'warning' | 'error' | 'working';

const CHIP: Record<ChipTone, { box: string; dot: string }> = {
  live: {
    box: 'bg-emerald-50 text-emerald-800 ring-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-200 dark:ring-emerald-800/70',
    dot: 'bg-emerald-500',
  },
  // Amber, as the corner card's Publish button is while changes wait (statusTone).
  pending: {
    box: 'bg-amber-50 text-amber-900 ring-amber-200 dark:bg-amber-950/40 dark:text-amber-100 dark:ring-amber-800/70',
    dot: 'bg-amber-600 dark:bg-amber-400',
  },
  working: {
    box: 'bg-brand-50 text-brand-800 ring-brand-200 dark:bg-brand-950/50 dark:text-brand-200 dark:ring-brand-800/70',
    dot: 'bg-brand-600 dark:bg-brand-400 motion-safe:animate-pulse',
  },
  idle: {
    box: 'bg-slate-100 text-slate-700 ring-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:ring-slate-700',
    dot: 'bg-slate-400 dark:bg-slate-500',
  },
  warning: {
    box: 'bg-amber-50 text-amber-900 ring-amber-200 dark:bg-amber-950/40 dark:text-amber-100 dark:ring-amber-800/70',
    dot: 'bg-amber-500',
  },
  error: {
    box: 'bg-red-50 text-red-800 ring-red-200 dark:bg-red-950/40 dark:text-red-200 dark:ring-red-900/70',
    dot: 'bg-red-500',
  },
};

/** A state in a word or two, its dot and its words together so colour is never the only sign. */
export function StateChip({ tone, children }: { tone: ChipTone; children: ReactNode }) {
  const look = CHIP[tone];
  return (
    <span
      data-state-chip={tone}
      className={`inline-flex h-6 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold whitespace-nowrap ring-1 ring-inset ${look.box}`}
    >
      <span aria-hidden className={`size-1.5 rounded-full ${look.dot}`} />
      <span className="text-optical-line">{children}</span>
    </span>
  );
}

/** How long Reveal's grow and fold take (the theme's long duration, 250 ms), and a little over. */
const REVEAL_MS = 260;

type RevealPhase = 'hidden' | 'still' | 'entering' | 'leaving';

/**
 * What appears and goes in the panel (KB UI motion: animated add and remove): its row grows from nothing and fades
 * in, and folds away before it is taken out, so what is around it glides. Shown from the start, it is simply there.
 * Under reduced motion the app's global rule cuts the animation, and it appears and goes at once.
 */
export function Reveal({
  open,
  children,
  className,
}: {
  open: boolean;
  children: ReactNode;
  className?: string;
}) {
  const [phase, setPhase] = useState<RevealPhase>(open ? 'still' : 'hidden');
  if (open && (phase === 'hidden' || phase === 'leaving')) setPhase('entering');
  if (!open && (phase === 'still' || phase === 'entering')) setPhase('leaving');
  useEffect(() => {
    if (phase !== 'entering' && phase !== 'leaving') return;
    const timer = window.setTimeout(
      () => setPhase(phase === 'entering' ? 'still' : 'hidden'),
      REVEAL_MS,
    );
    return () => window.clearTimeout(timer);
  }, [phase]);
  if (phase === 'hidden') return null;
  if (phase === 'still') return <div className={className}>{children}</div>;
  return (
    <div
      data-reveal={phase}
      inert={phase === 'leaving' ? true : undefined}
      className={`grid ${phase === 'entering' ? 'animate-row-open' : 'animate-row-close'}`}
    >
      <div className={`min-h-0 overflow-hidden ${className ?? ''}`}>{children}</div>
    </div>
  );
}

/** Why an action failed, under what was pressed. */
export function ActionError({ message, className = '' }: { message: string; className?: string }) {
  return (
    <p role="alert" className={`${className} text-sm text-red-700 dark:text-red-300`}>
      {message}
    </p>
  );
}

export type DotTone = 'live' | 'idle' | 'waiting' | 'working' | 'error';

const DOT: Record<DotTone, string> = {
  live: 'bg-emerald-500',
  idle: 'bg-slate-300 dark:bg-slate-600',
  waiting: 'bg-amber-500',
  working: 'bg-brand-600 dark:bg-brand-400 motion-safe:animate-pulse',
  error: 'bg-red-500',
};

/** Colour is never the only sign: the row's words say the same. */
export function StateDot({ tone }: { tone: DotTone }) {
  return <span aria-hidden className={`size-2.5 shrink-0 rounded-full ${DOT[tone]}`} />;
}

const ROW_SIZE = {
  md: 'size-9 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800',
  sm: 'size-6 rounded-md hover:bg-slate-200/70 dark:hover:bg-slate-700',
} as const;

const ROW_BUTTON =
  'flex shrink-0 cursor-pointer items-center justify-center text-slate-600 transition-colors hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 disabled:cursor-not-allowed disabled:opacity-50 dark:text-slate-300 dark:hover:text-white';

/** An icon button in a row, its name in a tooltip and to a screen reader; a link when it has an `href`. */
export function RowButton({
  label,
  onClick,
  href,
  disabled = false,
  size = 'md',
  children,
}: {
  label: string;
  onClick?: () => void;
  href?: string;
  disabled?: boolean;
  /** `sm` inside a table's cell. */
  size?: keyof typeof ROW_SIZE;
  children: ReactNode;
}) {
  const look = `${ROW_BUTTON} ${ROW_SIZE[size]}`;
  return (
    <Tooltip label={label}>
      {href ? (
        <a
          href={href}
          target="_blank"
          // Not `noreferrer`: the published site is told it was opened from here, and counts no visit
          // (site-dashboard.md "What is counted").
          rel="noopener"
          aria-label={label}
          className={look}
        >
          {children}
        </a>
      ) : (
        <button
          type="button"
          aria-label={label}
          onClick={onClick}
          disabled={disabled}
          className={look}
        >
          {children}
        </button>
      )}
    </Tooltip>
  );
}

/** The time now, read again every `everyMs`, for "checked 2 minutes ago" and the history's "1 hour ago". */
export function useNow(everyMs: number): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), everyMs);
    return () => window.clearInterval(timer);
  }, [everyMs]);
  return now;
}
