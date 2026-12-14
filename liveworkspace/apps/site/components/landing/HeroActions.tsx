'use client';

import { useSession } from '@/lib/session';

export const HERO_PRIMARY =
  'relative w-full sm:w-auto touch-target-y inline-flex min-h-12 items-center justify-center gap-2 rounded-full forced-edge bg-slate-900 px-6 text-sm font-semibold text-white shadow-lg shadow-slate-900/15 transition hover:-translate-y-px hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 dark:bg-white dark:text-slate-900 dark:shadow-black/30 dark:hover:bg-slate-100 dark:focus-visible:outline-white';
export const HERO_SECONDARY =
  'relative w-full sm:w-auto touch-target-y inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-slate-300 bg-white/70 px-6 text-sm font-semibold text-slate-800 transition hover:border-slate-400 hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-100 dark:hover:border-slate-500 dark:hover:bg-slate-800 dark:focus-visible:outline-white';

// The hero's calls to action (liveworkspace/docs/specs/010-site/site.md "The front door"). Signed out: make the one
// account, or look at the apps first. Signed in, there is nothing to ask, so it offers the way on: Open Explorer and
// Our Apps. Until the page knows, it shows the signed-out pair, which is right for most visitors. Both pairs sit in
// boxes of one fixed width from `sm` (full width on a phone), so the swap moves nothing.
const EXPLORER_HREF = '/explorer';
// The shared button classes size to their words from `sm`; here that width is fixed instead.
const PRIMARY = HERO_PRIMARY.replace('sm:w-auto', 'sm:w-60');
const SECONDARY = HERO_SECONDARY.replace('sm:w-auto', 'sm:w-44');

export function HeroActions() {
  const session = useSession();
  const inside = session.state === 'in';

  return (
    <div
      data-hero-actions={inside ? 'signed-in' : 'signed-out'}
      className="mt-8 flex flex-col gap-3 sm:mt-9 sm:flex-row sm:flex-wrap sm:justify-start"
    >
      <a href={inside ? EXPLORER_HREF : '/sign-up?return=%2F'} className={PRIMARY}>
        {inside ? 'Open Explorer' : 'Create Your Free Account'}
      </a>
      <a href="#apps" className={SECONDARY}>
        {inside ? 'Our Apps' : 'Explore the Apps'}
      </a>
    </div>
  );
}
