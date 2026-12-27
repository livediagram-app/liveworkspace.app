import type { CourseChange } from '@liveknowledge/api-schema';

// What CourseBuild hands its panels: one change run with the view busy meanwhile, and a change to the course itself.
export type Run = <T>(
  action: () => Promise<T>,
  after?: (result: T) => void | Promise<void>,
  failed?: () => void,
) => void;
export type Change = (c: CourseChange, after?: () => void, failed?: () => void) => void;

export const CARD =
  'rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700/70 dark:bg-slate-900';
export const CARD_TITLE = 'text-[15px] font-semibold text-slate-900 dark:text-slate-50';
export const CARD_LINE = 'mt-1 text-[13px] leading-relaxed text-slate-600 dark:text-slate-300';
