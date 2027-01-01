import { ChevronRightIcon } from '@liveworkspace/ui';
import { EYEBROW } from '../../lib/eyebrow';
import type { FaqItem as FaqEntry } from '../../lib/faq';
import { FaqItem } from './FaqItem';

// A landing page's "Questions, answered" (livemanage, livesites), anchored #faq: some of /faq's questions as FaqItem
// cards, the copy on the left from `lg`, then a link to the rest. Native <details>, so it opens with no script.
export function LandingFaq({ items, lead }: { items: readonly FaqEntry[]; lead: string }) {
  return (
    <section
      id="faq"
      aria-labelledby="faq-title"
      className="scroll-mt-20 border-t border-slate-200/70 bg-white dark:border-slate-800/70 dark:bg-slate-900"
    >
      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-10 px-6 py-20 sm:py-24 lg:grid-cols-[20rem_minmax(0,1fr)] lg:gap-16">
        <div className="text-center lg:text-left">
          <p className={EYEBROW}>FAQ</p>
          <h2
            id="faq-title"
            className="mt-3 text-3xl font-semibold tracking-tight text-balance text-slate-900 sm:text-4xl dark:text-slate-100"
          >
            Questions, answered
          </h2>
          <p className="mt-4 text-lg leading-relaxed text-pretty text-slate-600 dark:text-slate-300">
            {lead}
          </p>
          <a
            href="/faq"
            className="group mt-6 inline-flex items-center gap-1 rounded-sm font-semibold text-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 pointer-coarse:min-h-11 dark:text-brand-300"
          >
            Read every question
            <ChevronRightIcon
              size={16}
              aria-hidden
              className="transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none"
            />
          </a>
        </div>
        <div className="flex flex-col gap-3">
          {items.map((item) => (
            <FaqItem key={item.q} q={item.q}>
              {item.a}
            </FaqItem>
          ))}
        </div>
      </div>
    </section>
  );
}
