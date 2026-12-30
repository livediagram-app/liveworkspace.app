import {
  lucideArrowLeftRight,
  lucideArrowRight,
  lucideGoal,
  lucideListOrdered,
  lucideUsers,
} from '@liveworkspace/icons/lucide';
import { lucideGlyph } from '@liveworkspace/ui';
import { EYEBROW } from '../lib/eyebrow';
import type { TemplatePage, TemplatePicture } from '../lib/template-pages';
import { Avatars, STEP_SCENES, TemplatePreviewPlate } from './TemplateAboutArt';

// About the template, on one template's page (each product's docs/specs/019-marketing/marketing-site.md "Template
// pages"): a bento of tiles at different weights. What it is for is the wide lead tile, the template peeking in at
// its corner; Who uses it sits on the app's brand tint; How it works runs the full width, a small scene over each
// step; the comparison that fits, where one does, closes it. A tile whose words are missing drops out and its
// neighbour takes the row, so a thin entry never leaves a hole.

const ArrowIcon = lucideGlyph(lucideArrowRight, 16);
const ForIcon = lucideGlyph(lucideGoal, 18);
const WhoIcon = lucideGlyph(lucideUsers, 18);
const StepsIcon = lucideGlyph(lucideListOrdered, 18);
const CompareIcon = lucideGlyph(lucideArrowLeftRight, 20);

const TILE =
  'rounded-3xl border border-slate-200 bg-white p-6 sm:p-7 dark:border-slate-700 dark:bg-slate-900';
const TILE_LABEL =
  'flex items-center gap-2.5 text-sm font-semibold text-brand-700 dark:text-brand-300';

export function TemplateAbout({
  page,
  product,
  steps,
  comparison,
  picture,
}: {
  page: TemplatePage;
  product: string;
  steps: readonly [string, string, string];
  comparison?: { href: string; name: string } | null;
  /** The template's photograph, where the product's templates are pictured rather than drawn. */
  picture?: TemplatePicture;
}) {
  const category = page.categories[0];
  const useFor = page.copy.useFor.trim();
  const usedBy = page.copy.usedBy.trim();
  return (
    <section
      aria-labelledby="template-about-title"
      className="mx-auto max-w-6xl px-6 py-16 sm:py-20"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className={EYEBROW}>About this template</p>
          <h2
            id="template-about-title"
            className="mt-3 max-w-3xl text-3xl font-semibold tracking-tight text-balance text-slate-900 sm:text-4xl dark:text-slate-100"
          >
            About the {page.title} template
          </h2>
        </div>
        {category ? (
          <span className="inline-flex shrink-0 items-center self-start rounded-full border border-slate-200 bg-white px-3 py-1.5 text-sm font-semibold text-slate-600 sm:self-auto dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
            <span className="text-optical-centre">{category.label}</span>
          </span>
        ) : null}
      </div>

      <div className="mt-9 grid gap-4 lg:grid-cols-6">
        {useFor ? (
          <div
            className={`relative flex flex-col gap-5 overflow-hidden md:max-lg:grid md:max-lg:grid-cols-[minmax(0,1fr)_15rem] md:max-lg:content-start md:max-lg:gap-x-8 lg:min-h-[18.75rem] ${TILE} ${usedBy ? 'lg:col-span-4' : 'lg:col-span-6'}`}
          >
            <h3 className={TILE_LABEL}>
              <ForIcon aria-hidden />
              What it is for
            </h3>
            <p className="relative z-10 text-lg leading-normal font-medium text-pretty text-slate-900 sm:text-[1.375rem] lg:max-w-[26rem] dark:text-slate-100">
              {useFor}
            </p>
            {/* The template itself, peeking in from the corner on a wide screen, beside the words on a tablet and
                under them on a phone. */}
            <span
              aria-hidden
              className="mt-auto block w-full max-w-sm rounded-2xl border border-slate-200 bg-slate-50 p-2 md:max-lg:col-start-2 md:max-lg:row-span-2 md:max-lg:row-start-1 md:max-lg:mt-0 md:max-lg:self-center lg:absolute lg:-right-6 lg:-bottom-9 lg:mt-0 lg:w-[17rem] lg:max-w-none lg:-rotate-4 dark:border-slate-700 dark:bg-slate-800"
            >
              <TemplatePreviewPlate kind={page.kind} picture={picture} className="sm:p-3" />
            </span>
          </div>
        ) : null}

        {usedBy ? (
          <div
            className={`flex flex-col gap-5 rounded-3xl bg-brand-50 p-6 sm:p-7 dark:bg-brand-500/15 ${useFor ? 'lg:col-span-2' : 'lg:col-span-6'}`}
          >
            <h3 className={TILE_LABEL}>
              <WhoIcon aria-hidden />
              Who uses it
            </h3>
            <Avatars />
            <p className="text-[1.0625rem] leading-relaxed font-medium text-pretty text-slate-900 dark:text-slate-100">
              {usedBy}
            </p>
          </div>
        ) : null}

        <div className={`lg:col-span-6 ${TILE}`}>
          <h3 className={TILE_LABEL}>
            <StepsIcon aria-hidden />
            How it works
          </h3>
          <ol className="mt-5 grid gap-4 sm:grid-cols-3">
            {steps.map((step, i) => {
              const Scene = STEP_SCENES[i];
              return (
                <li
                  key={step}
                  className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-5 dark:border-slate-700 dark:bg-slate-800/60"
                >
                  <span aria-hidden className="flex h-16 items-center justify-center">
                    {Scene ? <Scene /> : null}
                  </span>
                  <span className="flex items-start gap-3">
                    <span
                      aria-hidden
                      className="pt-0.5 text-[0.8125rem] font-bold text-brand-700 tabular-nums dark:text-brand-300"
                    >
                      {String(i + 1).padStart(2, '0')}
                    </span>
                    <span className="text-[0.9375rem] leading-relaxed text-slate-600 dark:text-slate-300">
                      {step}
                    </span>
                  </span>
                </li>
              );
            })}
          </ol>
        </div>
      </div>

      {comparison ? (
        <a
          href={comparison.href}
          className="group mt-4 flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5 transition hover:border-brand-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 dark:border-slate-700 dark:bg-slate-900 dark:hover:border-brand-500/60"
        >
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">
            <CompareIcon aria-hidden />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-semibold text-slate-900 dark:text-slate-100">
              Coming from {comparison.name}?
            </span>
            <span className="block text-sm text-slate-600 dark:text-slate-400">
              See how {product} and {comparison.name} compare, and where each is the better pick.
            </span>
          </span>
          <span className="inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-brand-700 dark:text-brand-300">
            <span className="hidden sm:inline">Compare</span>
            <span className="transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none">
              <ArrowIcon aria-hidden />
            </span>
          </span>
        </a>
      ) : null}
    </section>
  );
}
