import { ChevronRightIcon } from '@livesites/ui';
import { FaqItem } from '@liveworkspace/marketing-site/components/faq/FaqItem';
import { EYEBROW } from '@liveworkspace/marketing-site/lib/eyebrow';
import { landingFaq } from '@/lib/landing-faq';

// "Questions, answered" (docs/specs/019-marketing/marketing-site.md "Brought up to the other apps' standard"),
// anchored #faq: six of /faq's questions (lib/landing-faq.ts) as the shared FaqItem cards, the copy on the left from
// `lg` and the questions beside it, then a link to the rest. Native <details>, so every answer is in the HTML and
// opens with no script.

const ITEMS = landingFaq();

export function LandingFaq() {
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
            What it costs, what you need and where your site lives. The rest are on the FAQ page.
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
          {ITEMS.map((item) => (
            <FaqItem key={item.q} q={item.q}>
              {item.a}
            </FaqItem>
          ))}
        </div>
      </div>
    </section>
  );
}
