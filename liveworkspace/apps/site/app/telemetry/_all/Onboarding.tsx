'use client';

import { useMemo } from 'react';
import { CompactEmptyState } from '@liveworkspace/ui';
import type { TelemetrySummary, TelemetryWindowKey } from '@liveworkspace/telemetry';
import { FlagGlyph } from '../_shared/glyphs';
import { previousSpanLabel, windowHighlightFrom, windowLabel } from '../_shared/windows';
import { formatShare } from './apps-compared';
import { onboardingFigures } from './onboarding-figures';
import { CARD } from './styles';
import { ChartBlock, SECOND, Tile } from './VisitorsAndAccounts';

// The first-run setup (liveworkspace/docs/specs/003-accounts/onboarding.md "Behaviour", Telemetry): how many new
// accounts reached the welcome and finished it, then each step reached, completed, skipped and left, so the step people
// drop off at shows, and a daily chart of the welcome reached against the setup finished.

const STEP_NAMES: Record<string, string> = {
  Welcome: 'Welcome',
  You: 'You',
  Connect: 'Connect',
  Ai: 'Your AI',
  Tools: 'Assistant and CLI',
  Team: 'Team',
  Start: 'Start',
};

export function Onboarding({
  summary,
  active,
}: {
  summary: TelemetrySummary;
  active: TelemetryWindowKey;
}) {
  const figures = useMemo(() => onboardingFigures(summary, active), [summary, active]);
  const daily = summary.daily;
  const against = previousSpanLabel(summary, active);
  const highlight = daily ? windowHighlightFrom(daily, active) : 0;
  const count = (n: number) => n.toLocaleString('en-GB');
  const most = Math.max(1, ...figures.steps.map((s) => s.Reached));

  return (
    <section aria-labelledby="onboarding">
      <h2 id="onboarding" className="mt-8 text-lg font-semibold text-slate-900 dark:text-slate-100">
        Onboarding
      </h2>
      <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
        The first-run setup on liveworkspace.app, in the {windowLabel(active).toLowerCase()}
        {against ? `, against ${against}` : ''}.
      </p>
      <div className={`${CARD} mt-4 p-5`}>
        {!figures.counted || !daily ? (
          <CompactEmptyState
            icon={<FlagGlyph />}
            title="No setups yet"
            description="Nobody has reached the welcome in the last 30 days."
          />
        ) : (
          <>
            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <Tile
                label="Reached the Welcome"
                value={count(figures.started.now)}
                now={figures.started.now}
                before={figures.started.before}
                against={against}
              />
              <Tile
                label="Finished"
                value={count(figures.finished.now)}
                now={figures.finished.now}
                before={figures.finished.before}
                against={against}
                detail={
                  figures.finishedShare === null
                    ? undefined
                    : `${formatShare(figures.finishedShare)} of those who reached it`
                }
              />
            </dl>
            <table className="mt-6 w-full text-left text-sm">
              <caption className="sr-only">
                Each step reached, completed, skipped and left with Finish later
              </caption>
              <thead className="text-xs text-slate-500 dark:text-slate-400">
                <tr>
                  <th scope="col" className="pb-2 font-medium">
                    Step
                  </th>
                  <th scope="col" className="w-2/5 pb-2 font-medium">
                    <span className="sr-only">Reached, as a bar</span>
                  </th>
                  <th scope="col" className="pb-2 text-right font-medium">
                    Reached
                  </th>
                  <th scope="col" className="pb-2 text-right font-medium">
                    Completed
                  </th>
                  <th scope="col" className="pb-2 text-right font-medium">
                    Skipped
                  </th>
                  <th scope="col" className="pb-2 text-right font-medium">
                    Left
                  </th>
                </tr>
              </thead>
              <tbody className="tabular-nums text-slate-700 dark:text-slate-200">
                {figures.steps.map((s) => (
                  <tr key={s.step} className="border-t border-slate-100 dark:border-slate-800">
                    <th scope="row" className="py-2 pr-3 font-medium">
                      {STEP_NAMES[s.step] ?? s.step}
                    </th>
                    <td className="py-2 pr-3">
                      <span
                        aria-hidden
                        className="block h-2 rounded-full bg-[var(--color-brand-500)]"
                        style={{
                          width: `${(s.Reached / most) * 100}%`,
                          minWidth: s.Reached ? 4 : 0,
                        }}
                      />
                    </td>
                    <td className="py-2 text-right">{count(s.Reached)}</td>
                    <td className="py-2 text-right">{count(s.Completed)}</td>
                    <td className="py-2 text-right">{count(s.Skipped)}</td>
                    <td className="py-2 text-right">{count(s.Left)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="mt-6">
              <ChartBlock
                title="Reached and Finished per Day"
                caption="The welcome reached and the setup finished per day, last 30 days (UTC)"
                days={daily.days}
                highlight={highlight}
                series={[
                  {
                    label: 'Reached the Welcome',
                    color: 'var(--color-brand-500)',
                    values: figures.daily.started,
                  },
                  {
                    label: 'Finished',
                    color: 'currentColor',
                    values: figures.daily.finished,
                    ...SECOND,
                  },
                ]}
              />
            </div>
          </>
        )}
        <details className="mt-5 text-xs text-slate-500 dark:text-slate-400">
          <summary className="relative cursor-pointer font-medium text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-slate-100">
            What These Count
          </summary>
          <ul className="mt-2 list-disc space-y-1 pl-5 leading-relaxed">
            <li>
              Reached is a step opened. Completed is its Continue, Skipped its Skip, and Left is
              Finish later pressed on it. Finished is Start completed.
            </li>
            <li>
              Only new accounts see the setup, plus anyone who opens it again from Help or Settings.
              No name, address, key or team is ever sent.
            </li>
            <li>
              A browser that has turned telemetry off, or asks sites not to track, sends none of
              these.
            </li>
          </ul>
        </details>
      </div>
    </section>
  );
}
