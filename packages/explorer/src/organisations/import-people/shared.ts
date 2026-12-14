// Import From CSV's shared pieces (organisations.md "Importing people from a CSV"): the chosen file, the report's
// filter, plural words and the classes the steps share.

import type { ReactNode } from 'react';
import type { ImportRowInput } from '../../data/teams';

/** The chosen file: what it held, or why it can't be imported. */
export type Chosen = {
  name: string;
  size: number;
  rows: ImportRowInput[] | null;
  problem: ReactNode | null;
  /** The line under its name: "46 rows · 3 KB". */
  meta: string;
};

export type Filter = 'all' | 'skip' | 'new';

export const plural = (n: number, one: string, many: string) =>
  `${n.toLocaleString()} ${n === 1 ? one : many}`;

export const LINK =
  'inline-flex min-h-6 cursor-pointer items-center gap-1.5 rounded text-[13px] font-semibold text-brand-700 underline decoration-brand-700/35 underline-offset-[3px] hover:decoration-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 dark:text-brand-300 dark:decoration-brand-300/35 dark:hover:decoration-brand-300';
export const CARD = 'rounded-xl border border-slate-200 dark:border-slate-700';
export const CHIP =
  'inline-flex h-6 min-w-0 max-w-[9rem] items-center gap-1 rounded-md bg-slate-100 px-2 text-xs font-medium text-slate-700 dark:bg-slate-700/60 dark:text-slate-200';
export const NEW_CHIP =
  'inline-flex h-6 min-w-0 max-w-[9rem] items-center gap-1 rounded-md bg-brand-50 px-2 text-xs font-medium text-brand-700 ring-1 ring-inset ring-brand-200 dark:bg-brand-500/15 dark:text-brand-200 dark:ring-brand-500/30';
export const PILL =
  'inline-flex h-6 shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2.5 text-[11.5px] font-semibold ring-1 ring-inset';
export const ADD_PILL = `${PILL} bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-500/30`;
export const SKIP_PILL = `${PILL} bg-amber-50 text-amber-800 ring-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-500/30`;
export const NEW_PILL = `${PILL} bg-brand-50 text-brand-700 ring-brand-200 dark:bg-brand-500/15 dark:text-brand-200 dark:ring-brand-500/30`;
export const AMBER_TEXT = 'text-amber-800 dark:text-amber-300';

export const fullName = (r: ImportRowInput) => [r.firstName, r.lastName].filter(Boolean).join(' ');
