// The action bar's looks, shared by every kind's bar (SessionActionBar, StandupActionBar), and the strips above it:
// docs/specs/026-plan/session-tabs.md "The action bar".

export const BAR_SHELL = `flex min-h-16 flex-wrap landscape-phone:min-w-0 landscape-phone:flex-1 items-center gap-2 border-t max-sm:gap-x-2 max-sm:gap-y-1.5 max-sm:py-2.5 border-slate-200 bg-white/95 px-4 py-3 backdrop-blur sm:px-6 dark:border-slate-800 dark:bg-slate-900/95`;
export const secondary =
  'inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-[13px] font-medium text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800';
// On a phone, upright or held sideways, the other outcomes are square icon buttons (their names read to a screen
// reader), so they and the fill button share one row and the card keeps the screen.
export const compact = `${secondary} shrink-0 max-sm:w-10 max-sm:justify-center max-sm:px-0 landscape-phone:w-10 landscape-phone:justify-center landscape-phone:px-0`;
export const PHONE_HIDDEN = 'max-sm:sr-only landscape-phone:sr-only';
