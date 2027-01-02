import { SiteFooter } from '@/site';

// The shared footer's policies are liveworkspace's. This app's own two sit above it, on every page: a file about
// someone else brings duties the shared ones don't cover.
const LINK =
  'font-medium text-slate-700 underline hover:text-slate-900 pointer-coarse:inline-block pointer-coarse:py-3 dark:text-slate-200 dark:hover:text-white';

export function Footer() {
  return (
    <>
      <aside
        aria-label="Records about other people"
        className="border-t border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
      >
        <p className="mx-auto max-w-6xl px-6 py-5 text-sm text-slate-600 dark:text-slate-300">
          Keeping notes about someone else? Read{' '}
          <a href="/privacy" className={LINK}>
            who can see them
          </a>{' '}
          and{' '}
          <a href="/terms" className={LINK}>
            what you are responsible for
          </a>
          .
        </p>
      </aside>
      <SiteFooter />
    </>
  );
}
