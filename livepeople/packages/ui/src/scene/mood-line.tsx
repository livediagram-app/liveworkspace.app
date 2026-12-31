import type { CSSProperties } from 'react';
import { Face, type Mood } from './mood';

// The mood line: every catchup of the year as a point, high for good and low for rough, with a ribbon falling away
// under it. The app draws it across a person's banner; here it also crosses the hero. The lines stretch to any width
// and the faces, laid over them, never do.

type Point = readonly [x: number, mood: Mood];

/** Priya's year, January to December: the same one on every scene that shows her. */
export const YEAR_POINTS: readonly Point[] = [
  [4, 'okay'],
  [9, 'good'],
  [13, 'good'],
  [19, 'great'],
  [24, 'okay'],
  [29, 'okay'],
  [34, 'good'],
  [39, 'good'],
  [44, 'good'],
  [49, 'okay'],
  [54, 'okay'],
  [66, 'tough'],
  [71, 'okay'],
  [76, 'good'],
  [81, 'okay'],
  [86, 'tough'],
  [90, 'good'],
  [94, 'great'],
];

export const MOOD_Y: Record<Mood, number> = { great: 8, good: 20, okay: 40, tough: 63, rough: 78 };

/** One smooth line through the points, running off both edges. In a 100 by 100 box. */
export function moodPath(points: readonly Point[]): string {
  const at = points.map(([x, mood]) => [x, MOOD_Y[mood]] as const);
  const first = at[0]!;
  const last = at.at(-1)!;
  const all = [[-2, first[1]], ...at, [102, last[1] + 4]] as const;
  return all.reduce((d, [x, y], i) => {
    if (i === 0) return `M${x} ${y}`;
    const [px, py] = all[i - 1]!;
    const mid = Math.round(((px + x) / 2) * 100) / 100;
    return `${d}C${mid} ${py} ${mid} ${y} ${x} ${y}`;
  }, '');
}

const LINES = 15;

const TONE = {
  // Dark gold on the hero's gold fill; bright gold on its deep one in dark (--hero-line, app/art.css).
  ink: {
    line: 'var(--hero-line,#4a3500)',
    dot: 'bg-[var(--hero-line,#4a3500)]',
    ring: 'ring-[var(--hero-line,#4a3500)]',
  },
  // Cream lines on the banner's deep gold.
  cream: { line: '#fdf5c4', dot: 'bg-white', ring: 'ring-[#fdf5c4]' },
};

export function MoodLine({
  tone,
  faces = [],
  dots = false,
  faceSize = 30,
  points = YEAR_POINTS,
  draw = false,
  className = '',
}: {
  tone: keyof typeof TONE;
  /** The points that show their face, by index. */
  faces?: readonly number[];
  /** Mark the others with a dot. */
  dots?: boolean;
  faceSize?: number;
  points?: readonly Point[];
  /** Draw it in, once. */
  draw?: boolean;
  className?: string;
}) {
  const look = TONE[tone];
  const d = moodPath(points);
  return (
    <div aria-hidden className={className}>
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className={`absolute inset-0 h-full w-full overflow-visible ${draw ? 'lp-draw' : ''}`}
      >
        {Array.from({ length: LINES }, (_, i) => (
          <path
            key={i}
            d={d}
            fill="none"
            stroke={look.line}
            strokeOpacity={i === 0 ? 1 : 0.42 * (1 - i / LINES)}
            strokeWidth={i === 0 ? 2.5 : 1}
            vectorEffect="non-scaling-stroke"
            // Each line under the first sits lower and flatter, so the ribbon settles as it falls.
            transform={`translate(0 ${i * 4.4}) scale(1 ${1 - i * 0.045})`}
          />
        ))}
      </svg>
      {points.map(([x, mood], i) => {
        const place: CSSProperties = { left: `${x}%`, top: `${MOOD_Y[mood]}%` };
        const enter = draw ? 'lp-pop' : '';
        const at = { '--at': `${200 + x * 11}ms` } as CSSProperties;
        if (faces.includes(i))
          return (
            <span
              key={x}
              className="absolute -translate-x-1/2 -translate-y-1/2"
              style={{ ...place, ...at }}
            >
              <span className={`block rounded-full bg-white ring-2 ${look.ring} ${enter}`}>
                <Face mood={mood} size={faceSize} className="block" />
              </span>
            </span>
          );
        return dots ? (
          <span
            key={x}
            className={`absolute size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full ${look.dot}`}
            style={place}
          />
        ) : null;
      })}
    </div>
  );
}
