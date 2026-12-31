import type { Metadata } from 'next';
import { buttonClassName, ButtonContent } from '@liveworkspace/ui';
import { AccountCard, AccountPage } from '@/components/account/AccountPage';
import { AppMark } from '@/components/landing/AppLogo';
import { listedApps } from '@/lib/apps';
import { CONTACT_DELETED_ACCOUNT_URL } from '@/lib/legal';

// Sorry to See You Go (liveworkspace/docs/specs/010-site/site.md "Sorry to See You Go"; Work Tracker 1759): where every
// Delete Account ends, in every app and on this site. Static and the same for anyone: it needs no session and reads no
// account data. Kept out of search and out of the sitemap.
const TITLE = 'Sorry to see you go · liveworkspace';
export const metadata: Metadata = {
  title: TITLE,
  description: 'Your liveworkspace account is deleted. You’re welcome back anytime.',
  robots: { index: false, follow: false },
  openGraph: null,
};

// Every listed app, in a gentle arc: everything that went, and everything still here to come back to. The ends sit
// 10px down and the middle on the line, whatever the count.
const arcOffset = (i: number, count: number) => {
  const half = (count - 1) / 2;
  return half > 0 ? Math.round(10 * ((i - half) / half) ** 2) : 0;
};

const SECTION_TITLE = 'text-sm font-semibold text-slate-900 dark:text-slate-100';
const SECTION_TEXT = 'mt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-400';

export default function GoodbyePage() {
  const apps = listedApps('elsewhere');
  return (
    <AccountPage alone>
      <AccountCard narrow>
        <div aria-hidden className="mb-6 flex items-start justify-center gap-2.5">
          {apps.map((app, i) => (
            <span
              key={app.id}
              className="flex size-9 items-center justify-center rounded-xl bg-slate-50 ring-1 ring-slate-200 dark:bg-slate-900/60 dark:ring-slate-700"
              style={{ marginTop: `${arcOffset(i, apps.length)}px` }}
            >
              <AppMark app={app} className="size-5" />
            </span>
          ))}
        </div>
        <h1 className="text-center text-2xl font-semibold tracking-tight text-indigo-950 sm:text-[28px] dark:text-slate-100">
          Sorry to see you go
        </h1>
        <p className="mt-3 text-center text-sm leading-relaxed text-slate-600 dark:text-slate-400">
          Your liveworkspace account is deleted, along with everything that was only yours in every
          app. Thank you for the time you spent with us.
        </p>

        <div className="mt-7 flex flex-col divide-y divide-slate-100 border-t border-slate-100 dark:divide-slate-700/70 dark:border-slate-700/70">
          <section aria-labelledby="goodbye-back" className="py-5">
            <h2 id="goodbye-back" className={SECTION_TITLE}>
              Come back anytime
            </h2>
            <p className={SECTION_TEXT}>
              The door stays open. A new account takes a minute, and every app works without one
              too.
            </p>
            <a
              href="/sign-up"
              className={buttonClassName({ variant: 'secondary', size: 'md', className: 'mt-3' })}
            >
              <ButtonContent>Sign Up</ButtonContent>
            </a>
          </section>
          <section aria-labelledby="goodbye-why" className="pt-5">
            <h2 id="goodbye-why" className={SECTION_TITLE}>
              Tell us why you left
            </h2>
            <p className={SECTION_TEXT}>
              If you have a moment, we’d love to hear what we could have done better. A line or two
              is plenty.
            </p>
            <a
              href={CONTACT_DELETED_ACCOUNT_URL}
              target="_blank"
              rel="noopener"
              className={buttonClassName({ size: 'md', className: 'mt-3' })}
            >
              <ButtonContent>Tell Us Why</ButtonContent>
            </a>
          </section>
        </div>
      </AccountCard>
      <a
        href="/"
        className="inline-flex items-center text-sm font-medium text-slate-600 underline decoration-slate-300 underline-offset-4 transition-colors pointer-coarse:min-h-11 hover:text-slate-900 hover:decoration-slate-500 dark:text-slate-400 dark:decoration-slate-600 dark:hover:text-white dark:hover:decoration-slate-400"
      >
        Go to the Home Page
      </a>
    </AccountPage>
  );
}
