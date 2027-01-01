import { ChevronRightIcon } from '@liveworkspace/ui';
import { CATEGORY_ICONS } from './category-icons';
import type { LandingSection } from '@/lib/landing-content';

/** A card for each category, the whole of it a link to its page. */
export function FeatureTiles({
  sections,
  level,
  columns = 3,
}: {
  sections: readonly LandingSection[];
  /** The headings' level under the page's own. */
  level: 2 | 3;
  columns?: 2 | 3;
}) {
  const Heading = level === 2 ? 'h2' : 'h3';
  return (
    <ul className={`grid gap-5 sm:grid-cols-2 ${columns === 3 ? 'lg:grid-cols-3' : ''}`}>
      {sections.map((s) => {
        const Icon = CATEGORY_ICONS[s.id]!;
        return (
          <li key={s.id}>
            <a
              href={`/features/${s.id}`}
              className="group flex h-full flex-col rounded-2xl border border-slate-200 bg-white p-6 transition hover:border-brand-400 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 dark:border-slate-700 dark:bg-slate-900 dark:hover:border-brand-500/60"
            >
              <span className="flex size-10 items-center justify-center rounded-xl bg-[#f5c518] text-[#2a1f00]">
                <Icon size={20} />
              </span>
              <Heading className="mt-4 text-lg font-semibold text-slate-900 dark:text-slate-100">
                {s.label}
              </Heading>
              <p className="mt-1.5 flex-1 text-[15px] leading-relaxed text-pretty text-slate-600 dark:text-slate-300">
                {s.description}
              </p>
              <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-brand-700 dark:text-brand-300">
                {s.cta}
                <ChevronRightIcon
                  size={14}
                  aria-hidden
                  className="transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none"
                />
              </span>
            </a>
          </li>
        );
      })}
    </ul>
  );
}
