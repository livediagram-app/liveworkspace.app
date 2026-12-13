'use client';

// The organisation page's lists (Teams, People, Billing): one card of rows in place of tables (owner, 2026-12-12:
// "the tables are awful"). Each row leads with a coloured tile, then its name over a quiet line of facts, then its
// chips, then its status and actions at the right end. On a phone the facts and chips fold under the name and the
// actions stay on the right. Sized for the big case (design for large data): names truncate, long lists of names
// fold into "+N", and the header counts what is in the list.

import type { ReactNode } from 'react';
import { initialsOf } from '../teams/team-details';

/** A tile's colour, picked from its key so a team or person keeps theirs everywhere on the page. */
const TILE_TONES = [
  'bg-indigo-100 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-200',
  'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-200',
  'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-200',
  'bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-200',
  'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-200',
  'bg-violet-100 text-violet-700 dark:bg-violet-500/20 dark:text-violet-200',
  'bg-teal-100 text-teal-700 dark:bg-teal-500/20 dark:text-teal-200',
] as const;

function toneOf(key: string): string {
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) | 0;
  return TILE_TONES[Math.abs(h) % TILE_TONES.length]!;
}

/** The row's leading tile: a team's rounded square, a person's circle, initials in a colour from `colourKey`. */
export function Tile({
  name,
  colourKey,
  round = false,
}: {
  name: string;
  colourKey: string;
  round?: boolean;
}) {
  return (
    <span
      aria-hidden
      className={`inline-flex size-10 shrink-0 items-center justify-center text-[13px] font-bold ring-1 ring-black/5 dark:ring-white/10 ${round ? 'rounded-full' : 'rounded-xl'} ${toneOf(colourKey)}`}
    >
      <span className="text-optical-centre">{initialsOf(name)}</span>
    </span>
  );
}

/** The card of rows, with a header naming what it holds and how many ("8 teams · 3 on Pro"). */
export function OrgList({
  label,
  summary,
  aside,
  children,
  footer,
  ...data
}: {
  label: string;
  summary?: ReactNode;
  aside?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
} & Record<`data-${string}`, string>) {
  return (
    <section
      aria-label={label}
      className="@container overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:border-slate-700 dark:bg-slate-800/80"
      {...data}
    >
      {summary || aside ? (
        <header className="flex min-h-11 flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/70 px-4 py-2 dark:border-slate-700/60 dark:bg-slate-900/30">
          <span className="text-[12.5px] font-medium tabular-nums text-slate-500 dark:text-slate-400">
            {summary}
          </span>
          {aside}
        </header>
      ) : null}
      <ul className="m-0 list-none divide-y divide-slate-100 p-0 dark:divide-slate-700/60">
        {children}
      </ul>
      {footer}
    </section>
  );
}

/** One row: tile, name over its facts, chips, then status and actions at the right end. */
export function OrgRow({
  tile,
  title,
  facts,
  chips,
  status,
  actions,
  ...data
}: {
  tile: ReactNode;
  title: ReactNode;
  facts?: ReactNode;
  chips?: ReactNode;
  status?: ReactNode;
  actions?: ReactNode;
} & Record<`data-${string}`, string>) {
  return (
    <li
      className="group flex min-w-0 items-center gap-3.5 px-4 py-3 transition-colors duration-micro hover:bg-slate-50/80 max-sm:gap-3 max-sm:px-3 dark:hover:bg-slate-700/25"
      {...data}
    >
      {tile}
      <div className="flex min-w-0 flex-1 flex-col gap-1 @3xl:flex-row @3xl:items-center @3xl:gap-4">
        <div className="flex min-w-0 flex-col @3xl:w-[38%] @3xl:shrink-0">
          <div className="min-w-0 truncate text-[14px] font-semibold leading-5 text-slate-900 dark:text-slate-100">
            {title}
          </div>
          {facts ? (
            <div className="min-w-0 truncate text-[12.5px] leading-[18px] text-slate-500 dark:text-slate-400">
              {facts}
            </div>
          ) : null}
        </div>
        {chips ? <div className="flex min-w-0 flex-1 items-center gap-1.5">{chips}</div> : null}
      </div>
      {status ? <div className="flex shrink-0 items-center gap-2">{status}</div> : null}
      {actions ? <div className="flex shrink-0 items-center gap-1">{actions}</div> : null}
    </li>
  );
}

/** A status pill: Pro in the brand with its spark, Free quiet, anything else neutral. */
export function StatusPill({
  tone,
  children,
  ...data
}: {
  tone: 'pro' | 'free' | 'neutral' | 'admin';
  children: ReactNode;
} & Record<`data-${string}`, string>) {
  const look =
    tone === 'pro'
      ? 'bg-gradient-to-r from-brand-600 to-indigo-600 text-white ring-transparent shadow-sm'
      : tone === 'admin'
        ? 'bg-brand-50 text-brand-700 ring-brand-200 dark:bg-brand-500/15 dark:text-brand-200 dark:ring-brand-500/40'
        : tone === 'free'
          ? 'bg-transparent text-slate-500 ring-slate-300 dark:text-slate-400 dark:ring-slate-600'
          : 'bg-slate-100 text-slate-600 ring-slate-200 dark:bg-slate-700 dark:text-slate-300 dark:ring-slate-600';
  return (
    <span
      className={`inline-flex h-6 shrink-0 items-center whitespace-nowrap rounded-full px-2.5 text-[11.5px] font-semibold ring-1 ${look}`}
      {...data}
    >
      <span className="text-optical-line">{children}</span>
    </span>
  );
}

/** Names in a line of facts, the first `shown` and then "+N" (a team's admins). */
export function namesLine(names: readonly string[], shown = 2): string {
  if (names.length <= shown) return names.join(', ');
  return `${names.slice(0, shown).join(', ')} +${names.length - shown}`;
}
