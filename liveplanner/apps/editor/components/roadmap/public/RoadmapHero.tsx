'use client';

// The roadmap's header (docs/specs/026-plan/public-roadmap.md "What a visitor sees"): a box in the tab's finish, washed
// in the theme's colours (a band through the columns' colours, two soft lights), holding the title, the Intro, a quiet count of ideas and votes, Your Ideas and the page's
// one filled button, Suggest an Idea.
import type { PublicRoadmap } from '@liveplanner/api-schema';
import { ACCENT_BUTTON, Glyph, QUIET_BUTTON, SURFACE } from './roadmap-ui';

const NUMBER = new Intl.NumberFormat();

export function roadmapStats(data: Pick<PublicRoadmap, 'columns' | 'voting'>): string {
  const ideas = data.columns.reduce((n, c) => n + c.count, 0);
  const parts = [`${NUMBER.format(ideas)} ${ideas === 1 ? 'idea' : 'ideas'}`];
  if (data.voting) {
    const votes = data.columns.reduce(
      (n, c) => n + c.cards.reduce((m, card) => m + (card.votes ?? 0), 0),
      0,
    );
    parts.push(`${NUMBER.format(votes)} ${votes === 1 ? 'vote' : 'votes'}`);
  }
  return parts.join(' · ');
}

export function RoadmapHero({
  data,
  myIdeas,
  onSuggest,
  onMyIdeas,
}: {
  data: PublicRoadmap;
  // How many ideas this browser suggested here; Your Ideas shows from one.
  myIdeas: number;
  onSuggest: () => void;
  onMyIdeas: () => void;
}) {
  const suggest = data.ideas || data.suggestPath !== null;
  // The theme's colours, as the columns wear them: the band runs through them and the two lights take the first two.
  const colors = data.columns.map((c) => c.color).filter((c): c is string => !!c);
  const band =
    colors.length > 1
      ? `linear-gradient(90deg, ${colors.join(', ')})`
      : (colors[0] ?? 'var(--form-accent)');
  const light = (i: number) => colors[i] ?? colors[0] ?? 'var(--form-accent)';
  return (
    <header
      className={`relative isolate overflow-hidden rounded-3xl px-5 py-7 shadow-[0_1px_3px_rgb(15_23_42/0.06)] sm:px-9 sm:py-9 ${SURFACE}`}
    >
      {/* The accent's wash: a band along the top and two soft lights, behind everything. */}
      <span aria-hidden className="absolute inset-x-0 top-0 h-1.5" style={{ background: band }} />
      <span
        aria-hidden
        className="absolute -right-24 -top-40 -z-10 size-[26rem] rounded-full opacity-[0.16] blur-3xl dark:opacity-25"
        style={{ background: light(0) }}
      />
      <span
        aria-hidden
        className="absolute -bottom-52 left-1/3 -z-10 size-[22rem] rounded-full opacity-[0.10] blur-3xl dark:opacity-20"
        style={{ background: light(1) }}
      />
      <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between lg:gap-10">
        <div className="min-w-0 max-w-3xl">
          <h1 className="text-[30px] font-bold leading-tight tracking-tight text-slate-900 [overflow-wrap:anywhere] sm:text-[38px] dark:text-slate-50">
            {data.title}
          </h1>
          {data.intro ? (
            <p className="mt-3 whitespace-pre-line text-[16px] leading-relaxed text-slate-600 [overflow-wrap:anywhere] dark:text-slate-300">
              {data.intro}
            </p>
          ) : data.voting ? (
            <p className="mt-3 text-[16px] leading-relaxed text-slate-600 dark:text-slate-300">
              Vote for the ideas you want most.
            </p>
          ) : null}
          <p className="mt-4 text-[13px] font-medium tabular-nums text-slate-500 dark:text-slate-400">
            {roadmapStats(data)}
          </p>
        </div>
        {suggest || myIdeas > 0 ? (
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {myIdeas > 0 ? (
              <button
                type="button"
                onClick={onMyIdeas}
                aria-haspopup="dialog"
                className={`h-11 px-4 text-[14px] ${QUIET_BUTTON}`}
              >
                Your Ideas
                <span className="rounded-full bg-slate-900/[0.07] px-1.5 text-[12px] font-semibold tabular-nums dark:bg-white/10">
                  <span className="text-optical-line">{myIdeas}</span>
                </span>
              </button>
            ) : null}
            {data.ideas ? (
              <button
                type="button"
                onClick={onSuggest}
                aria-haspopup="dialog"
                className={`h-11 px-5 text-[15px] ${ACCENT_BUTTON}`}
              >
                <Glyph.idea />
                Suggest an Idea
              </button>
            ) : data.suggestPath ? (
              <a
                href={data.suggestPath}
                target="_blank"
                rel="noopener"
                className={`h-11 px-5 text-[15px] ${ACCENT_BUTTON}`}
              >
                <Glyph.idea />
                Suggest an Idea
              </a>
            ) : null}
          </div>
        ) : null}
      </div>
    </header>
  );
}
