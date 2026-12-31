// Fifteen lines, each a little lower, flatter and fainter than the one above: the shape of a year of catchups.
import { useId } from 'react';
import { moodPath, type MoodPoint } from '@/lib/person/mood';

const LINES = 14;

export function MoodRibbon({
  points,
  height = 176,
  on = 'banner',
  className = '',
}: {
  points: readonly MoodPoint[];
  height?: number;
  on?: 'banner' | 'card';
  className?: string;
}) {
  const id = useId();
  if (points.length === 0) return null;
  const step = height / 32;
  const line = (n: number) => moodPath(points, { height, drop: n * step, flatten: n * 0.035 });
  return (
    <svg
      aria-hidden
      viewBox={`0 0 1000 ${height}`}
      preserveAspectRatio="none"
      className={`absolute inset-0 size-full ${on === 'banner' ? '[--ribbon-a:var(--own-line-a)] [--ribbon-b:var(--own-line-b)]' : '[--ribbon-a:var(--own-ink)] [--ribbon-b:var(--own-edge)]'} ${className}`}
    >
      <defs>
        <linearGradient id={`${id}l`} x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="var(--ribbon-a)" />
          <stop offset=".55" stopColor="var(--ribbon-b)" />
          <stop offset="1" stopColor="var(--ribbon-a)" />
        </linearGradient>
        <linearGradient id={`${id}f`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="var(--ribbon-a)" stopOpacity=".34" />
          <stop offset="1" stopColor="var(--ribbon-a)" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${line(0)}L1000 ${height}L0 ${height}z`} fill={`url(#${id}f)`} />
      <g fill="none" stroke={`url(#${id}l)`} vectorEffect="non-scaling-stroke">
        {Array.from({ length: LINES }, (_, i) => LINES - i).map((n) => (
          <path
            key={n}
            d={line(n)}
            strokeWidth="1.2"
            vectorEffect="non-scaling-stroke"
            opacity={0.66 - (n - 1) * 0.043}
          />
        ))}
        <path d={line(0)} strokeWidth="3" vectorEffect="non-scaling-stroke" />
      </g>
    </svg>
  );
}
