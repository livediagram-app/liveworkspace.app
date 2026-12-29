// Bulk Create's view classes (docs/specs/007-editor/blueprints/bulk-create.md "Presentation and UX"): its rows as Link
// to Data's, its section headings, and the column chip the list and the canvas share.
export const ROW =
  'flex w-full min-w-0 cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-300 pointer-coarse:min-h-11';
export const ROW_IDLE =
  'text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800/70';
export const ROW_ON =
  'bg-brand-50 text-brand-800 ring-1 ring-brand-200 dark:bg-brand-500/15 dark:text-brand-100 dark:ring-brand-500/30';
export const HEADING =
  'text-[11px] font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400';
export const NOTE = 'text-xs text-slate-500 dark:text-slate-400';
export const WARN = 'text-xs text-amber-700 dark:text-amber-300';
export const SELECT =
  'h-8 min-w-0 cursor-pointer rounded-md border border-slate-200 bg-white px-2 text-xs text-slate-700 hover:border-brand-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-300 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 pointer-coarse:h-11';
export const CHIP =
  'inline-flex max-w-full items-center truncate rounded-md px-1.5 py-0.5 text-[11px] font-semibold';
export const CHIP_ON = 'bg-brand-700 text-white dark:bg-brand-600';
export const CHIP_MISSING = 'bg-amber-600 text-white';
export const CHIP_IDLE =
  'cursor-pointer border border-slate-200 bg-white text-slate-700 hover:border-brand-300 hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-300 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:text-brand-200 pointer-coarse:min-h-9';
