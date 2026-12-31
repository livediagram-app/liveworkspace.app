import type { BrandApp } from '@liveworkspace/brand';
import { AppLogo, AppMark, brandAppOf } from '@/components/landing/AppLogo';
import { listedApps, type ListedApp } from '@/lib/apps';
import {
  BLOG_APPS,
  BLOG_PATH,
  appPath,
  articlePath,
  longDate,
  readMinutes,
  type BlogArticle,
} from '@/lib/blog';
import { GuideArt } from './GuideArt';

// The blog's shared pieces (liveworkspace/docs/specs/010-site/site.md "The Blog"): the hero with its app filters,
// an app's name in its own colours, and a guide's card in its three sizes (lead, grid, Read Next).

export function listedApp(app: BrandApp): ListedApp | undefined {
  return listedApps('elsewhere').find((listed) => brandAppOf(listed.id) === app);
}

/** The apps a guide uses, each its logo and name. */
export function AppNames({ apps }: { apps: readonly BrandApp[] }) {
  return (
    // The apps' logos read as words, so an agent's Markdown leaves them out (the guide names its apps in its words).
    <span data-agent-skip="" className="flex flex-wrap gap-x-4 gap-y-1.5">
      {apps.map((app) => {
        const listed = listedApp(app);
        return listed ? <AppLogo key={app} app={listed} size="xs" /> : null;
      })}
    </span>
  );
}

const CHIP =
  'relative inline-flex min-h-11 shrink-0 items-center rounded-full border px-4 text-sm font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-600';
const CHIP_OFF =
  'border-slate-200 bg-white text-slate-900 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-white dark:hover:border-slate-700 dark:hover:bg-slate-800';
const CHIP_ON =
  'border-slate-900 bg-slate-900 text-white dark:border-white dark:bg-white dark:text-slate-900';

/** The blog's hero: its eyebrow, heading and line, and a row of filters, All Guides then each app. */
export function BlogHero({
  eyebrow = 'Blog',
  title,
  lede,
  current,
}: {
  eyebrow?: React.ReactNode;
  title: React.ReactNode;
  lede: string;
  /** The filter this page is: 'all', an app, or none (a topic's page). */
  current: 'all' | BrandApp | null;
}) {
  return (
    <section className="relative overflow-hidden">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(70%_60%_at_15%_0%,rgb(14_165_233/0.12),transparent_70%),radial-gradient(60%_60%_at_95%_30%,rgb(139_92_246/0.12),transparent_70%)] dark:bg-[radial-gradient(70%_60%_at_15%_0%,rgb(14_165_233/0.18),transparent_70%),radial-gradient(60%_60%_at_95%_30%,rgb(139_92_246/0.18),transparent_70%)]"
      />
      <div className="relative mx-auto max-w-7xl px-4 pt-14 pb-10 sm:px-6 sm:pt-18">
        <div className="grid items-end gap-7 lg:grid-cols-[1.6fr_1fr] lg:gap-12">
          <div>
            <p className="text-sm font-semibold tracking-[.18em] text-slate-500 uppercase dark:text-slate-400">
              {eyebrow}
            </p>
            <h1 className="mt-4 text-[2.5rem] leading-[1.04] font-semibold tracking-[-0.03em] text-balance text-slate-900 sm:text-5xl lg:text-6xl dark:text-white">
              {title}
            </h1>
          </div>
          <p className="text-lg leading-relaxed text-pretty text-slate-600 sm:text-xl dark:text-slate-300">
            {lede}
          </p>
        </div>
        <nav aria-label="Guides by app" data-agent-skip="" className="mt-10">
          <ul className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
            <li>
              <a
                href={BLOG_PATH}
                aria-current={current === 'all' ? 'page' : undefined}
                className={`${CHIP} ${current === 'all' ? CHIP_ON : CHIP_OFF}`}
              >
                All Guides
              </a>
            </li>
            {BLOG_APPS.map((app) => {
              const listed = listedApp(app);
              if (!listed) return null;
              const on = current === app;
              return (
                <li key={app}>
                  <a
                    href={appPath(app)}
                    aria-current={on ? 'page' : undefined}
                    aria-label={`${app} guides`}
                    className={`${CHIP} ${on ? CHIP_ON : CHIP_OFF}`}
                  >
                    {/* On the filled chip the app's own inks would vanish, so its name takes the chip's. */}
                    {on ? (
                      <span className="inline-flex items-center gap-1 text-[13px] font-semibold tracking-tight">
                        <AppMark app={listed} className="size-4" />
                        {app}
                      </span>
                    ) : (
                      <AppLogo app={listed} size="xs" />
                    )}
                  </a>
                </li>
              );
            })}
          </ul>
        </nav>
      </div>
    </section>
  );
}

const meta = (article: BlogArticle, dated: boolean) =>
  `${dated ? `${longDate(article.updated)} · ` : ''}${readMinutes(article)} min read`;

const CARD =
  'group block overflow-hidden rounded-3xl border border-slate-200 bg-white transition-[border-color,box-shadow] hover:border-slate-300 hover:shadow-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700 dark:hover:shadow-none';
const TITLE_HOVER =
  'group-hover:underline group-hover:decoration-slate-300 group-hover:underline-offset-4 dark:group-hover:decoration-slate-600';

/** The lead guide: its picture beside its words, the width of the page. */
export function LeadGuide({ article }: { article: BlogArticle }) {
  return (
    <a
      href={articlePath(article.slug)}
      className={`${CARD} grid items-center lg:grid-cols-[1.35fr_1fr]`}
    >
      <GuideArt picture={article.picture} eager />
      <div className="flex flex-col justify-center gap-4 p-6 sm:p-10">
        <AppNames apps={article.apps} />
        <h2
          className={`text-[1.7rem] leading-[1.15] font-semibold tracking-[-0.02em] text-balance text-slate-900 sm:text-[2rem] dark:text-white ${TITLE_HOVER}`}
        >
          {article.title}
        </h2>
        <p className="text-base leading-relaxed text-slate-600 dark:text-slate-300">
          {article.summary}
        </p>
        <p className="text-sm text-slate-500 dark:text-slate-400">Updated {meta(article, true)}</p>
      </div>
    </a>
  );
}

/** A guide in a grid: its picture over its words. `small` is Read Next's, with no line or date. */
export function GuideCard({
  article,
  small = false,
  heading: Heading = 'h3',
}: {
  article: BlogArticle;
  small?: boolean;
  heading?: 'h2' | 'h3';
}) {
  return (
    <a href={articlePath(article.slug)} className={CARD}>
      <GuideArt picture={article.picture} />
      <div className={`flex flex-col ${small ? 'gap-2.5 p-5 sm:p-6' : 'gap-3 p-6 sm:p-7'}`}>
        <AppNames apps={article.apps} />
        <Heading
          className={`${small ? 'text-[1.2rem]' : 'text-[1.3rem] sm:text-[1.45rem]'} leading-[1.25] font-semibold tracking-[-0.015em] text-balance text-slate-900 dark:text-white ${TITLE_HOVER}`}
        >
          {article.title}
        </Heading>
        {small ? null : (
          <p className="text-base leading-relaxed text-slate-600 dark:text-slate-300">
            {article.summary}
          </p>
        )}
        <p className="text-sm text-slate-500 dark:text-slate-400">{meta(article, !small)}</p>
      </div>
    </a>
  );
}
