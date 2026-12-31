import { PlatformLink } from '@liveworkspace/ui';
import { PageHero } from '@liveworkspace/marketing-site/components/PageHero';
import type { ReactNode } from 'react';
import { Footer } from './Footer';
import { Header } from './Header';

export type LegalPart = { id: string; title: string; body: ReactNode };

/** /privacy and /terms: what livepeople adds to liveworkspace's own policies, which still apply. */
export function LegalArticle({
  eyebrow,
  title,
  lede,
  policy,
  parts,
}: {
  eyebrow: string;
  title: string;
  lede: string;
  policy: { path: string; name: string };
  parts: readonly LegalPart[];
}) {
  return (
    <>
      <Header surface="Home" />
      <main className="pb-20 sm:pb-24">
        <PageHero eyebrow={eyebrow} title={title} lede={lede} />
        <article className="mx-auto max-w-3xl px-6 pt-12">
          <p className="rounded-xl border border-brand-200 bg-brand-50 px-5 py-4 text-slate-800 dark:border-brand-500/40 dark:bg-brand-500/10 dark:text-slate-200">
            livepeople is one of liveworkspace’s apps, so the{' '}
            <PlatformLink
              path={policy.path}
              className="font-semibold text-brand-700 underline dark:text-brand-300"
            >
              {policy.name}
            </PlatformLink>{' '}
            applies here too. This page adds what is different about keeping a file on someone else.
          </p>
          {parts.map((part) => (
            <section
              key={part.id}
              id={part.id}
              aria-labelledby={`${part.id}-title`}
              className="mt-10 scroll-mt-24"
            >
              <h2
                id={`${part.id}-title`}
                className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100"
              >
                {part.title}
              </h2>
              <div className="mt-3 space-y-4 text-lg leading-relaxed text-pretty text-slate-600 dark:text-slate-300 [&_li]:ml-5 [&_li]:list-disc [&_ul]:space-y-2">
                {part.body}
              </div>
            </section>
          ))}
          <p className="mt-12 border-t border-slate-200 pt-6 text-slate-600 dark:border-slate-700 dark:text-slate-300">
            A question about any of this?{' '}
            <a
              href="/help/contact/"
              className="font-semibold text-brand-700 underline dark:text-brand-300"
            >
              Get in touch
            </a>
            .
          </p>
        </article>
      </main>
      <Footer />
    </>
  );
}
