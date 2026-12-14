// The Page Health tile's picture (docs/specs/030-knowledgebase/insights.md "Every tile draws a picture", Work Tracker
// 1694): the knowledgebase's average Health Score on a track of 0 to 100, filled in its word's colour, with marks where
// Fair (45) and Healthy (75) begin. A 28px strip like the other tiles' pictures; hidden from screen readers, its words
// said as the tile's description (`averageHealthSpoken`).
import {
  HEALTH_FAIR_MIN,
  HEALTH_HEALTHY_MIN,
  type PageHealthLabel,
} from '@liveknowledge/knowledge';
import { HEALTH_TONE } from '@/components/knowledge/PageHealthScore';

const MARKS = [HEALTH_FAIR_MIN, HEALTH_HEALTHY_MIN];

export function HealthGauge({
  average,
  label,
}: {
  /** Undefined with no pages: the bare track. */
  average: number | undefined;
  label: PageHealthLabel | undefined;
}) {
  const filled = average !== undefined && label !== undefined;
  return (
    <span aria-hidden data-tile-visual="health" className="mt-2 block h-7">
      <span className="relative block h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
        {filled ? (
          <span
            data-health-gauge={label}
            className={`absolute inset-y-0 left-0 rounded-full ${HEALTH_TONE[label].fill}`}
            style={{ width: `${Math.max(2, Math.min(100, average))}%` }}
          />
        ) : null}
        {MARKS.map((at) => (
          <span
            key={at}
            className="absolute inset-y-0 w-px bg-white/90 dark:bg-slate-900/90"
            style={{ left: `${at}%` }}
          />
        ))}
      </span>
      <span className="relative mt-1 block h-4 text-[11px] leading-4 text-slate-500 dark:text-slate-400">
        <span className="absolute left-0">0</span>
        {MARKS.map((at) => (
          <span
            key={at}
            className="absolute -translate-x-1/2 tabular-nums"
            style={{ left: `${at}%` }}
          >
            {at}
          </span>
        ))}
        <span className="absolute right-0">100</span>
      </span>
    </span>
  );
}
