// How a catchup felt, drawn as the app draws it: five faces, each with its own mouth so it never rests on colour alone.

export type Mood = 'rough' | 'tough' | 'okay' | 'good' | 'great';

export const MOODS: readonly Mood[] = ['rough', 'tough', 'okay', 'good', 'great'];

export const MOOD_NAME: Record<Mood, string> = {
  rough: 'Rough',
  tough: 'Tough',
  okay: 'Okay',
  good: 'Good',
  great: 'Great',
};

const MOUTH: Record<Mood, string> = {
  rough: 'M8 16.8c1-2 2.4-3 4-3s3 1 4 3M7.3 7.6l2.6 1M16.7 7.6l-2.6 1',
  tough: 'M8 16.4c1-1.7 2.4-2.5 4-2.5s3 .8 4 2.5',
  okay: 'M8.3 15.2h7.4',
  good: 'M8 13.8c1 1.7 2.4 2.5 4 2.5s3-.8 4-2.5',
  great: 'M7.5 13.2h9c-.4 2.7-2.2 4.2-4.5 4.2s-4.1-1.5-4.5-4.2z',
};

const LOW = 'fill-[#fde3d3] stroke-[#b42318] dark:fill-[#54210f] dark:stroke-[#fdba9b]';
const HIGH = 'fill-[#d1fae5] stroke-[#047857] dark:fill-[#063f31] dark:stroke-[#6ee7b7]';
const MID = 'fill-[#fef3c7] stroke-[#92400e] dark:fill-[#4a2c07] dark:stroke-[#fcd34d]';

const LOOK: Record<Mood, string> = { rough: LOW, tough: LOW, okay: MID, good: HIGH, great: HIGH };

/** The card head's tint behind a face, and the words beside it. */
export const MOOD_TINT: Record<Mood, string> = {
  rough: 'bg-[#fde3d3] text-[#8f1c12] dark:bg-[#54210f] dark:text-[#fdba9b]',
  tough: 'bg-[#fde3d3] text-[#8f1c12] dark:bg-[#54210f] dark:text-[#fdba9b]',
  okay: 'bg-[#fef3c7] text-[#92400e] dark:bg-[#4a2c07] dark:text-[#fcd34d]',
  good: 'bg-[#d1fae5] text-[#065f46] dark:bg-[#063f31] dark:text-[#6ee7b7]',
  great: 'bg-[#d1fae5] text-[#065f46] dark:bg-[#063f31] dark:text-[#6ee7b7]',
};

export function Face({
  mood,
  size = 24,
  className = '',
}: {
  mood: Mood;
  size?: number;
  className?: string;
}) {
  return (
    <svg
      aria-hidden
      width={size}
      height={size}
      viewBox="0 0 24 24"
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`shrink-0 ${LOOK[mood]} ${className}`}
    >
      <circle cx={12} cy={12} r={10} />
      <path d={MOUTH[mood]} fill={mood === 'great' ? 'currentColor' : 'none'} fillOpacity={0.15} />
      <path d="M9 9.6v.4M15 9.6v.4" fill="none" />
    </svg>
  );
}
