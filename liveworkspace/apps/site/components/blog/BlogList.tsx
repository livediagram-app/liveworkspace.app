import type { BrandApp } from '@liveworkspace/brand';
import { JsonLd, type BreadcrumbItem } from '@liveworkspace/ui';
import { Footer } from '@/components/Footer';
import { Header } from '@/components/Header';
import { ClosingBanner } from '@/components/landing/ClosingBanner';
import { BLOG_FEED_PATH, type BlogArticle } from '@/lib/blog';
import { BlogBreadcrumb } from './BlogBreadcrumb';
import { BlogClosingActions } from './BlogClosing';
import { BlogHero, GuideCard, LeadGuide } from './BlogParts';
import { listedApp } from './GuideCardParts';
import { BlogSearch, BlogSearchResults } from './search/BlogSearch';
import { AppMark } from '@/components/landing/AppLogo';
import { BUTTON } from './ArticleBody';

// A list of guides (liveworkspace/docs/specs/010-site/site.md "The Blog", Front page): the breadcrumb bar, the hero with its search and filters,
// the lead guide the width of the page, then Latest Guides two to a row (one on a phone), and the closing banner. The
// front page, each app's filter and each topic are this page with their own guides; an app with none yet says so. A
// search's results take the guides' place (search/BlogSearch.tsx).

const GRADIENT =
  'bg-gradient-to-r from-sky-600 via-indigo-500 to-violet-600 bg-clip-text text-transparent dark:from-sky-400 dark:via-indigo-300 dark:to-violet-400';

export const BLOG_TITLE = (
  <>
    Good ways of working, <span className={GRADIENT}>ready to use</span>.
  </>
);
export const BLOG_LEDE =
  'Practical guides for teams, each with a board, plan or page you can open and make your own.';

export function BlogList({
  articles,
  current,
  eyebrow,
  title = BLOG_TITLE,
  lede = BLOG_LEDE,
  emptyApp,
  crumbs,
  jsonLd = [],
}: {
  articles: readonly BlogArticle[];
  current: 'all' | BrandApp | null;
  eyebrow?: React.ReactNode;
  title?: React.ReactNode;
  lede?: string;
  /** The app whose filter this is, for its empty state. */
  emptyApp?: BrandApp;
  /** The breadcrumb after Home (lib/blog/crumbs.ts). */
  crumbs: BreadcrumbItem[];
  jsonLd?: readonly unknown[];
}) {
  const [lead, ...rest] = articles;
  return (
    <>
      <Header />
      <BlogBreadcrumb items={crumbs} />
      {jsonLd.map((data, i) => (
        <JsonLd key={i} data={data} />
      ))}
      <main>
        <BlogSearch>
          <BlogHero eyebrow={eyebrow} title={title} lede={lede} current={current} />
          <BlogSearchResults>
            {lead ? (
              <>
                <section aria-label="Lead guide" className="mx-auto max-w-7xl px-4 pb-8 sm:px-6">
                  <LeadGuide article={lead} />
                </section>
                {rest.length ? (
                  <section className="mx-auto max-w-7xl px-4 pt-8 sm:px-6">
                    <div className="mb-7 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
                      <h2 className="text-[1.7rem] leading-[1.15] font-semibold tracking-[-0.02em] text-slate-900 sm:text-[2rem] dark:text-white">
                        Latest Guides
                      </h2>
                      <FeedLink />
                    </div>
                    <div className="grid gap-5 sm:grid-cols-2 lg:gap-8">
                      {rest.map((article) => (
                        <GuideCard key={article.slug} article={article} />
                      ))}
                    </div>
                  </section>
                ) : (
                  <div className="mx-auto flex max-w-7xl justify-end px-4 sm:px-6">
                    <FeedLink />
                  </div>
                )}
              </>
            ) : emptyApp ? (
              <EmptyApp app={emptyApp} />
            ) : null}
          </BlogSearchResults>
        </BlogSearch>
        <ClosingBanner title="Try it on your own work.">
          <BlogClosingActions />
        </ClosingBanner>
      </main>
      <Footer />
    </>
  );
}

/** The feed, for a reader that follows the blog (every blog page also links it in its head). */
function FeedLink() {
  return (
    <a
      href={BLOG_FEED_PATH}
      className="relative touch-target-y inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 transition-colors hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
    >
      <svg
        aria-hidden
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        className="size-4"
      >
        <path d="M4 11a9 9 0 0 1 9 9M4 4a16 16 0 0 1 16 16" />
        <circle cx="5" cy="19" r="1" />
      </svg>
      RSS Feed
    </a>
  );
}

const SECONDARY =
  'relative inline-flex min-h-12 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 text-base font-semibold text-slate-900 transition-colors hover:border-slate-300 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:hover:border-slate-600 dark:hover:bg-slate-800';

/** An app with no guides yet: its mark, a line saying the first are on their way, its templates and the Community. */
function EmptyApp({ app }: { app: BrandApp }) {
  const listed = listedApp(app);
  return (
    <section className="mx-auto max-w-7xl px-4 pt-4 sm:px-6">
      <div className="flex flex-col items-center gap-3 rounded-3xl border border-slate-200 bg-white px-6 py-14 text-center dark:border-slate-800 dark:bg-slate-900">
        {listed ? <AppMark app={listed} className="size-[72px]" /> : null}
        <h2 className="text-[1.7rem] leading-[1.15] font-semibold tracking-[-0.02em] text-balance text-slate-900 sm:text-[2rem] dark:text-white">
          No {app} Guides Yet
        </h2>
        <p className="max-w-[460px] text-base leading-relaxed text-slate-600 dark:text-slate-300">
          The first ones are on their way. Until then, start from a template or see what others have
          made.
        </p>
        <div className="mt-3 flex flex-wrap justify-center gap-3">
          <a href={`${listed?.url ?? `https://www.${app}.app`}/templates`} className={BUTTON}>
            Browse Templates
          </a>
          <a href="/community" className={SECONDARY}>
            See the Community
          </a>
        </div>
      </div>
    </section>
  );
}
