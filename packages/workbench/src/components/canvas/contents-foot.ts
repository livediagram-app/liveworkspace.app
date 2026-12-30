// The foot of a docked contents sidebar (each product's docs/specs/007-editor/pages-mode.md "Contents"; livesites's
// site-editor.md "Pages sidebar"): one row pinned under the list, a wide Add Page in an outline and a square control
// at its right (Contents Options in livedocuments and livedesign, Collapse Pages in livesites), both 38 px tall.

/** The row: pinned under the scrolling list, a hairline above it. */
export const CONTENTS_FOOT_ROW =
  'flex shrink-0 items-center gap-1.5 border-t border-slate-100 p-3 dark:border-slate-800';

/** The wide Add Page: the outline every foot control shares, its + and words centred by their ink. */
export const CONTENTS_FOOT_BUTTON =
  'flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-brand-600 disabled:cursor-not-allowed disabled:opacity-40';

/** At rest, and on hover a brand tint. */
export const CONTENTS_FOOT_IDLE =
  'border-slate-200 bg-white text-slate-700 hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700 active:bg-brand-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-brand-400/60 dark:hover:bg-brand-500/20 dark:hover:text-brand-100 dark:active:bg-brand-500/30';

/** The square control at the row's right, the height of Add Page. */
export const CONTENTS_FOOT_SQUARE =
  'flex h-[38px] w-[38px] shrink-0 cursor-pointer items-center justify-center rounded-lg border transition focus-visible:outline-2 focus-visible:outline-brand-600';

/** The square at rest (a quieter ink than Add Page's words). */
export const CONTENTS_FOOT_SQUARE_REST =
  'border-slate-200 bg-white text-slate-600 hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700 active:bg-brand-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-brand-400/60 dark:hover:bg-brand-500/20 dark:hover:text-brand-100 dark:active:bg-brand-500/30';
