'use client';

import { Swatch } from '../_shared/chart-hover/Swatch';
import { emphasisProps, useEmphasisStore } from '../_shared/chart-hover/emphasis';
import type { StackSeries } from '../_shared/StackTrendChart';
import { SeriesChart } from './SeriesChart';

// The second line of each chart: neutral slate, dashed, so the two read apart by shape as well as colour.
export const SECOND: Pick<StackSeries, 'className' | 'dashed'> = {
  className: 'text-slate-500 dark:text-slate-400',
  dashed: true,
};

// A titled daily chart with its legend (liveworkspace/docs/specs/008-telemetry/telemetry.md "Apps Compared").
export function ChartBlock({
  title,
  caption,
  days,
  highlight,
  series,
  totalLabel,
}: {
  title: string;
  caption: string;
  days: number[];
  highlight: number;
  series: StackSeries[];
  totalLabel?: string;
}) {
  const emphasis = useEmphasisStore();
  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-200">{title}</h4>
        <ul className="flex gap-3 text-[11px] text-slate-500 dark:text-slate-400">
          {series.map((s) => (
            <li
              key={s.label}
              className="flex items-center gap-1.5"
              {...emphasisProps(emphasis, s.label)}
            >
              <Swatch series={s} />
              {s.label}
            </li>
          ))}
        </ul>
      </div>
      <div className="mt-3">
        <SeriesChart
          caption={caption}
          days={days}
          series={series}
          highlightFromIndex={highlight}
          heightClassName="h-32"
          totalLabel={totalLabel}
          emphasis={emphasis}
        />
      </div>
    </div>
  );
}
