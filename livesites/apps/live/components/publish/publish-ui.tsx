'use client';

// The Publish panel's small shared parts: a section's heading, a state's dot, a row's icon button.
import { useEffect, useState, type ReactNode } from 'react';
import { Tooltip } from '@livesites/ui';

export function PanelHeading({ id, children }: { id: string; children: ReactNode }) {
  return (
    <h3
      id={id}
      className="text-xs font-semibold uppercase tracking-[0.05em] text-slate-500 dark:text-slate-400"
    >
      {children}
    </h3>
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

const ROW_BUTTON =
  'flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 disabled:cursor-not-allowed disabled:opacity-50 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white';

/** An icon button in a row, its name in a tooltip and to a screen reader; a link when it has an `href`. */
export function RowButton({
  label,
  onClick,
  href,
  disabled = false,
  children,
}: {
  label: string;
  onClick?: () => void;
  href?: string;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <Tooltip label={label}>
      {href ? (
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={label}
          className={ROW_BUTTON}
        >
          {children}
        </a>
      ) : (
        <button
          type="button"
          aria-label={label}
          onClick={onClick}
          disabled={disabled}
          className={ROW_BUTTON}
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
