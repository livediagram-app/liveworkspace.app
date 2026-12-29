import { JsonLd } from '@liveworkspace/ui';
import { Footer } from '@/components/Footer';
import { Header } from '@/components/Header';
import { ClosingBanner } from '@/components/landing/ClosingBanner';
import {
  BLOG_PATH,
  longDate,
  readMinutes,
  readNext,
  topicById,
  topicPath,
  type BlogArticle,
} from '@/lib/blog';
import { articleBreadcrumbJsonLd, blogPostingJsonLd } from '@/lib/blog/seo';
import { ArticleBody, BUTTON, tocRows } from './ArticleBody';
import { BlogClosingActions } from './BlogClosing';
import { AppNames, GuideCard } from './BlogParts';
import { GuideArt } from './GuideArt';
import { OnThisPage } from './OnThisPage';

// A guide (liveworkspace/docs/specs/010-site/site.md "The Blog", The guide page): its breadcrumb, apps, heading,
// line and byline beside its picture; then On This Page, the words and a card for its board side by side (stacked
// below `lg`, On This Page closed above the words); Read Next; and the closing banner.

const CRUMB =
  'relative touch-target-y underline underline-offset-[3px] transition-colors hover:text-slate-900 dark:hover:text-white';

export function ArticlePage({ article }: { article: BlogArticle }) {
  const topic = topicById(article.topic);
  return (
    <>
      <Header />
      <JsonLd data={blogPostingJsonLd(article)} />
      <JsonLd data={articleBreadcrumbJsonLd(article)} />
      <main>
        <article>
          <header className="relative overflow-hidden">
            <div
              aria-hidden
              className="pointer-events-none absolute inset-0 bg-[radial-gradient(70%_60%_at_15%_0%,rgb(14_165_233/0.12),transparent_70%),radial-gradient(60%_60%_at_95%_30%,rgb(139_92_246/0.12),transparent_70%)] dark:bg-[radial-gradient(70%_60%_at_15%_0%,rgb(14_165_233/0.18),transparent_70%),radial-gradient(60%_60%_at_95%_30%,rgb(139_92_246/0.18),transparent_70%)]"
            />
            <div className="relative mx-auto max-w-7xl px-4 pt-10 pb-12 sm:px-6">
              <nav
                aria-label="Breadcrumb"
                data-agent-skip=""
                className="text-sm text-slate-500 dark:text-slate-400"
              >
                <a href={BLOG_PATH} className={CRUMB}>
                  Blog
                </a>
                {topic ? (
                  <>
                    <span aria-hidden className="px-2">
                      /
                    </span>
                    <a href={topicPath(topic.id)} className={CRUMB}>
                      {topic.name}
                    </a>
                  </>
                ) : null}
              </nav>
              <div className="mt-7 grid items-center gap-8 lg:grid-cols-[1.05fr_1fr] lg:gap-14">
                <div className="flex flex-col gap-5">
                  <AppNames apps={article.apps} />
                  <h1 className="text-[2.25rem] leading-[1.06] font-semibold tracking-[-0.03em] text-balance text-slate-900 sm:text-[2.75rem] xl:text-[3.25rem] dark:text-white">
                    {article.title}
                  </h1>
                  <p className="text-lg leading-relaxed text-pretty text-slate-600 sm:text-xl dark:text-slate-300">
                    {article.lede}
                  </p>
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    By the liveworkspace Team · Updated{' '}
                    <time dateTime={article.updated}>{longDate(article.updated)}</time> ·{' '}
                    {readMinutes(article)} min read
                  </p>
                </div>
                <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
                  <GuideArt picture={article.picture} eager />
                </div>
              </div>
            </div>
          </header>
          <div className="mx-auto grid max-w-7xl gap-7 px-4 pt-8 pb-6 sm:px-6 lg:grid-cols-[200px_minmax(0,680px)_240px] lg:justify-between lg:gap-12 lg:pt-14">
            <OnThisPage rows={tocRows(article)} />
            <ArticleBody article={article} />
            <aside data-agent-skip="" className="sticky top-24 hidden self-start lg:block">
              <div className="flex flex-col gap-3.5 rounded-3xl border border-slate-200 bg-white p-[22px] dark:border-slate-800 dark:bg-slate-900">
                <p className="text-lg leading-[1.3] font-semibold text-slate-900 dark:text-white">
                  {article.try.name}
                </p>
                <p className="text-[15px] leading-relaxed text-slate-600 dark:text-slate-300">
                  {article.try.hint}
                </p>
                <a href={article.try.href} className={BUTTON}>
                  {article.try.action}
                </a>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  {article.try.note ?? `Free. Opens in ${article.try.app}.`}
                </p>
              </div>
            </aside>
          </div>
        </article>
        <section className="mx-auto max-w-7xl px-4 pt-16 sm:px-6">
          <h2 className="mb-6 text-[1.7rem] leading-[1.15] font-semibold tracking-[-0.02em] text-slate-900 sm:text-[2rem] dark:text-white">
            Read Next
          </h2>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
            {readNext(article).map((next) => (
              <GuideCard key={next.slug} article={next} small />
            ))}
          </div>
        </section>
        <ClosingBanner title="Try it on your own work.">
          <BlogClosingActions />
        </ClosingBanner>
      </main>
      <Footer />
    </>
  );
}
