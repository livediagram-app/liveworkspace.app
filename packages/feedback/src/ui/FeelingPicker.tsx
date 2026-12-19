'use client';

// How Do You Feel? (liveworkspace/docs/specs/007-community/feedback.md "The window", 2): five faces in one row,
// Frustrated on the left to Love It on the right, each a toggle button. Pressing one picks it, pressing the picked one
// unpicks it; at most one is picked. A picked face takes its feeling's colour, on its tint: a scale from red to green
// (rose, orange, amber, lime, emerald), so the two ends never read alike.
import { FEELINGS, type Feeling } from '../index';

type Face = {
  eyes: string;
  mouth: string;
  // The picked look: the tile's tint and border, and the face's and name's colour.
  picked: string;
  ink: string;
};

// Each face drawn in a 24 x 24 box around a 9.5 circle: its eyes and mouth.
export const FACES: Record<Feeling, Face> = {
  Frustrated: {
    eyes: 'M7.8 8.6l2.4 1M16.2 8.6l-2.4 1',
    mouth: 'M8.5 16.2c1.2-1.7 5.8-1.7 7 0',
    picked: 'border-rose-600 bg-rose-50 dark:border-rose-400 dark:bg-rose-500/15',
    ink: 'text-rose-700 dark:text-rose-300',
  },
  Confused: {
    eyes: 'M9 9.6v.8M15 9.6v.8',
    mouth: 'M8.8 15.4c.8-.9 1.6-.9 2.4 0s1.6.9 2.4 0 1.6-.9 2.4 0',
    picked: 'border-orange-600 bg-orange-50 dark:border-orange-400 dark:bg-orange-500/15',
    ink: 'text-orange-700 dark:text-orange-300',
  },
  Okay: {
    eyes: 'M9 9.6v.8M15 9.6v.8',
    mouth: 'M9 15h6',
    picked: 'border-amber-600 bg-amber-50 dark:border-amber-400 dark:bg-amber-500/15',
    ink: 'text-amber-800 dark:text-amber-300',
  },
  Happy: {
    eyes: 'M9 9.6v.8M15 9.6v.8',
    mouth: 'M8.5 14.3c1.2 1.6 5.8 1.6 7 0',
    picked: 'border-lime-600 bg-lime-50 dark:border-lime-400 dark:bg-lime-500/15',
    ink: 'text-lime-700 dark:text-lime-300',
  },
  'Love It': {
    eyes: 'M7.6 10.4c.6-1 1.9-1 2.5 0M13.9 10.4c.6-1 1.9-1 2.5 0',
    mouth: 'M7.5 13.5c1.4 3.4 7.6 3.4 9 0z',
    picked: 'border-emerald-600 bg-emerald-50 dark:border-emerald-400 dark:bg-emerald-500/15',
    ink: 'text-emerald-700 dark:text-emerald-300',
  },
};

const TILE =
  'flex min-h-[76px] cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border-[1.5px] px-1 pb-2 pt-2.5 max-sm:px-0 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 max-sm:min-h-[72px]';
const REST =
  'border-slate-200 bg-white text-slate-500 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400 dark:hover:border-slate-600 dark:hover:bg-slate-800';

export function FeelingPicker({
  value,
  onChange,
  labelId,
}: {
  value: Feeling | null;
  onChange: (next: Feeling | null) => void;
  labelId: string;
}) {
  return (
    <div role="group" aria-labelledby={labelId} className="grid grid-cols-5 gap-2 max-sm:gap-1">
      {FEELINGS.map((feeling) => {
        const face = FACES[feeling];
        const on = value === feeling;
        return (
          <button
            key={feeling}
            type="button"
            aria-pressed={on}
            data-feeling={feeling}
            onClick={() => onChange(on ? null : feeling)}
            className={`${TILE} ${on ? `${face.picked} ${face.ink}` : REST}`}
          >
            <svg
              viewBox="0 0 24 24"
              aria-hidden="true"
              className="size-9 max-sm:size-[34px]"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="12" cy="12" r="9.5" />
              <path d={face.eyes} />
              <path d={face.mouth} />
            </svg>
            <span
              className={`whitespace-nowrap text-xs font-medium leading-4 max-sm:tracking-tighter ${on ? '' : 'text-slate-700 dark:text-slate-200'}`}
            >
              {feeling}
            </span>
          </button>
        );
      })}
    </div>
  );
}
