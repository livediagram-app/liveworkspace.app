'use client';

// Speed, last publish (docs/specs/040-publishing/publishing.md "Speed"): the home page's Largest Paint, Layout Shift
// and Response, each in its rating's colour with its rating in words, labelled as estimates from the built files
// (nothing here is measured in a visitor's browser), and All Pages listing every page's weight and picture count.
import { useId, useState } from 'react';
import type { BuildSummary, Rating } from '@livesites/api-schema/publish';
import { HoverCard } from '@livesites/ui';
import { PanelHeading } from './publish-ui';
import {
  formatMs,
  formatSeconds,
  formatShift,
  pageSpeedWords,
  RATING_WORDS,
} from './publish-words';

const TILE: Record<Rating, string> = {
  good: 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200',
  'needs-work': 'bg-amber-50 text-amber-900 dark:bg-amber-950/40 dark:text-amber-200',
  poor: 'bg-red-50 text-red-800 dark:bg-red-950/40 dark:text-red-200',
};

/** What the numbers are worked out from. */
const HOW =
  'Worked out from the published files for a phone on a 4G connection. Real visitors’ numbers vary.';

export function PublishSpeed({
  build,
  showFixes = true,
  layout = 'tiles',
}: {
  build: BuildSummary;
  /** What to fix, for someone who can fix it. */
  showFixes?: boolean;
  /** `rows`: one line a number, for a narrow column, with how they are worked out behind Estimated. */
  layout?: 'tiles' | 'rows';
}) {
  const id = useId();
  const [all, setAll] = useState(false);
  const home = build.speed[0];
  if (!home) return null;
  const tiles: { label: string; value: string; rating: Rating }[] = [
    { label: 'Largest Paint', value: formatSeconds(home.lcpMs), rating: home.ratings.lcp },
    { label: 'Layout Shift', value: formatShift(home.cls), rating: home.ratings.cls },
    { label: 'Response', value: formatMs(home.inpMs), rating: home.ratings.inp },
  ];
  return (
    <section aria-labelledby={`${id}-title`} className="flex flex-col gap-2.5">
      {layout === 'rows' ? (
        <>
          <div className="flex items-baseline justify-between gap-2">
            <h4
              id={`${id}-title`}
              className="text-[13px] font-semibold text-slate-900 dark:text-slate-100"
            >
              Speed, Last Publish
            </h4>
            <HoverCard title="Estimated" description={HOW}>
              <button
                type="button"
                className="touch-target relative cursor-help rounded text-xs text-slate-600 underline decoration-dotted underline-offset-2 outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-slate-400"
              >
                Estimated
              </button>
            </HoverCard>
          </div>
          <dl className="grid gap-2 @2xl:grid-cols-3 @4xl:grid-cols-1">
            {tiles.map((t) => (
              <div
                key={t.label}
                data-speed-row=""
                className={`flex items-baseline gap-2 rounded-lg px-3 py-2 whitespace-nowrap ${TILE[t.rating]}`}
              >
                <dt className="min-w-0 flex-1 truncate text-[13px]">{t.label}</dt>
                <dd className="text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                  {t.value}
                </dd>
                <dd className="text-[11px] font-medium">{RATING_WORDS[t.rating]}</dd>
              </div>
            ))}
          </dl>
        </>
      ) : (
        <>
          <div className="flex items-baseline justify-between gap-2">
            <PanelHeading id={`${id}-title`}>Speed, Last Publish</PanelHeading>
            <span className="text-xs text-slate-500 dark:text-slate-400">Estimated</span>
          </div>
          <dl className="grid grid-cols-3 gap-2">
            {tiles.map((t) => (
              <div
                key={t.label}
                className={`flex flex-col rounded-xl px-2.5 py-2 ${TILE[t.rating]}`}
              >
                <dt className="flex-1 text-xs">{t.label}</dt>
                <dd className="text-lg font-bold tabular-nums text-slate-900 dark:text-white">
                  {t.value}
                </dd>
                <dd className="text-[11px] font-medium">{RATING_WORDS[t.rating]}</dd>
              </div>
            ))}
          </dl>
          <p className="text-xs text-slate-500 dark:text-slate-400">{HOW}</p>
        </>
      )}
      {showFixes && home.fixes.length > 0 ? (
        <ul className="flex list-disc flex-col gap-1 pl-5 text-sm text-slate-600 dark:text-slate-300">
          {home.fixes.map((f) => (
            <li key={f}>{f}</li>
          ))}
        </ul>
      ) : null}
      <div>
        <button
          type="button"
          aria-expanded={all}
          aria-controls={id}
          onClick={() => setAll((v) => !v)}
          className="cursor-pointer text-sm font-medium text-brand-700 underline-offset-2 hover:underline dark:text-brand-300"
        >
          {all ? 'Hide Pages' : 'All Pages'}
        </button>
        {all ? (
          <table id={id} className="mt-2 w-full text-left text-sm">
            <caption className="sr-only">Every page’s weight and estimated Largest Paint</caption>
            <thead>
              <tr className="text-xs text-slate-500 dark:text-slate-400">
                <th scope="col" className="py-1 pr-2 font-medium">
                  Page
                </th>
                <th scope="col" className="py-1 font-medium">
                  Weight, Pictures, Largest Paint
                </th>
              </tr>
            </thead>
            <tbody>
              {build.speed.map((p) => (
                <tr
                  key={p.route}
                  className="border-t border-slate-100 text-slate-700 dark:border-slate-800 dark:text-slate-200"
                >
                  <th scope="row" className="max-w-[9rem] truncate py-1.5 pr-2 font-medium">
                    {p.title || p.route}
                  </th>
                  <td className="py-1.5 tabular-nums">{pageSpeedWords(p)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : null}
      </div>
    </section>
  );
}
