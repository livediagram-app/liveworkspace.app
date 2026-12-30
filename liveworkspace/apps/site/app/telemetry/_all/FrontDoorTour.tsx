'use client';

import { useMemo } from 'react';
import { CompactEmptyState } from '@liveworkspace/ui';
import type { TelemetrySummary, TelemetryWindowKey } from '@liveworkspace/telemetry';
import { PlayGlyph } from '../_shared/glyphs';
import { previousSpanLabel, windowHighlightFrom, windowLabel } from '../_shared/windows';
import { formatShare } from './apps-compared';
import { introFigures } from './front-door-tour';
import { CARD } from './styles';
import { ChartBlock, SECOND } from './ChartBlock';
import { Tile } from './VisitorsAndAccounts';

// The front door's tour (liveworkspace/docs/specs/006-media/tours.md "Telemetry"): the platform's intro video on
// liveworkspace.app, from a press to watch to the end. Each step's total in the window against the span before, then
// two daily charts: opened against started, and watched to the end against closed early. These are liveworkspace.app's
// own events; each app's own landing tour is on that app's Pages tab.
export function FrontDoorTour({
  summary,
  active,
}: {
  summary: TelemetrySummary;
  active: TelemetryWindowKey;
}) {
  const figures = useMemo(() => introFigures(summary, active), [summary, active]);
  const daily = summary.daily;
  const against = previousSpanLabel(summary, active);
  const highlight = daily ? windowHighlightFrom(daily, active) : 0;
  const { steps } = figures;
  const count = (n: number) => n.toLocaleString('en-GB');

  return (
    <section aria-labelledby="front-door-tour">
      <h2
        id="front-door-tour"
        className="mt-8 text-lg font-semibold text-slate-900 dark:text-slate-100"
      >
        Front Door Tour
      </h2>
      <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
        The intro video on liveworkspace.app, in the {windowLabel(active).toLowerCase()}
        {against ? `, against ${against}` : ''}.
      </p>
      <div className={`${CARD} mt-4 p-5`}>
        {!figures.counted || !daily ? (
          <CompactEmptyState
            icon={<PlayGlyph />}
            title="No tours watched yet"
            description="Nobody has opened the front door's tour in the last 30 days."
          />
        ) : (
          <>
            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Tile
                label="Opened"
                value={count(steps.Opened.now)}
                now={steps.Opened.now}
                before={steps.Opened.before}
                against={against}
              />
              <Tile
                label="Started"
                value={count(steps.Played.now)}
                now={steps.Played.now}
                before={steps.Played.before}
                against={against}
              />
              <Tile
                label="Watched to the End"
                value={count(steps.Ended.now)}
                now={steps.Ended.now}
                before={steps.Ended.before}
                against={against}
                detail={
                  figures.endedShare === null
                    ? undefined
                    : `${formatShare(Math.min(figures.endedShare, 1))} of started`
                }
              />
              <Tile
                label="Failed to Play"
                value={count(steps.Refused.now)}
                now={steps.Refused.now}
                before={steps.Refused.before}
                against={against}
                rising="bad"
              />
            </dl>
            <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
              <ChartBlock
                title="Opened and Started per Day"
                caption="Front door tours opened and started per day, last 30 days (UTC)"
                days={daily.days}
                highlight={highlight}
                series={[
                  {
                    label: 'Opened',
                    color: 'var(--color-brand-500)',
                    values: figures.daily.Opened,
                  },
                  {
                    label: 'Started',
                    color: 'currentColor',
                    values: figures.daily.Played,
                    ...SECOND,
                  },
                ]}
              />
              <ChartBlock
                title="Watched to the End and Closed Early per Day"
                caption="Front door tours watched to the end and closed early per day, last 30 days (UTC)"
                days={daily.days}
                highlight={highlight}
                series={[
                  {
                    label: 'Watched to the End',
                    color: 'var(--color-brand-500)',
                    values: figures.daily.Ended,
                  },
                  {
                    label: 'Closed Early',
                    color: 'currentColor',
                    values: figures.daily.Closed,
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
              Opened is the band's poster or a chapter pressed. Started is the video playing after
              that. Chapters jumped to in the player count too, beside these.
            </li>
            <li>
              Watched to the End is the last frame reached. Closed Early is the player shut after it
              started and before the end. Failed to Play is a video that could not load.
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
