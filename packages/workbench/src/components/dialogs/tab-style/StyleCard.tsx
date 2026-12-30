'use client';

// A Style home's cards and its Quick Picks heading (liveworkspace/docs/specs/011-workbench/tab-style.md "The Style
// home's parts"): each part of the look a card of its own, two to a row, a small picture of what it is now, its name
// over its value and a chevron, opening the part in place; and the heading row of the carousel of whole looks under
// them, its name at the left and Shuffle at the right. livedocuments' Tab Style home and livesites' Style share them.
import type { ButtonHTMLAttributes, CSSProperties, ReactNode } from 'react';
import { lucideGlyph } from '@liveworkspace/ui';
import { lucideChevronRight } from '@liveworkspace/icons/lucide';

const Chevron = lucideGlyph(lucideChevronRight, 14);

// A row as a card of its own, two to a row: a smaller picture on a phone.
export const STYLE_CARD =
  'group grid w-full min-w-0 cursor-pointer grid-cols-[44px_minmax(0,1fr)_auto] items-center gap-2.5 rounded-xl border border-slate-200 px-2.5 py-2.5 text-left transition-colors hover:border-slate-300 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 sm:grid-cols-[56px_minmax(0,1fr)_auto] dark:border-slate-700 dark:hover:border-slate-600 dark:hover:bg-slate-800/60';
export const STYLE_CARD_THUMB =
  'relative aspect-video w-11 overflow-hidden rounded-md ring-1 ring-slate-200 sm:w-14 dark:ring-slate-700';
export const STYLE_CARD_KICK =
  'block text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400';
// A card whose part cannot be changed now: shown, but not offered.
const DISABLED =
  'disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:border-slate-200 disabled:hover:bg-transparent dark:disabled:hover:border-slate-700';

export type StyleCardProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children' | 'type'> & {
  // Its name, in capitals over the value.
  label: string;
  value: string;
  // The picture of the part as it is now.
  thumb: ReactNode;
  // The picture's own background (a fill drawn as it is); the default is a quiet well.
  thumbClassName?: string;
  thumbStyle?: CSSProperties | undefined;
};

/** One part of the look as a card: its picture, its name over its value, a chevron; a press opens it. */
export function StyleCard({
  label,
  value,
  thumb,
  thumbClassName = 'flex items-center justify-center bg-slate-50 text-slate-500 dark:bg-slate-800/60 dark:text-slate-300',
  thumbStyle,
  className = '',
  ...button
}: StyleCardProps) {
  return (
    <button
      type="button"
      aria-label={`${label}: ${value}`}
      {...button}
      className={`${STYLE_CARD} ${DISABLED} ${className}`}
    >
      <span className={`${STYLE_CARD_THUMB} ${thumbClassName}`} style={thumbStyle}>
        {thumb}
      </span>
      <span className="min-w-0">
        <span className={STYLE_CARD_KICK}>{label}</span>
        <span className="block truncate text-[13px] font-semibold text-slate-900 dark:text-slate-100">
          {value}
        </span>
      </span>
      <Chevron className="text-slate-400 transition-transform group-hover:translate-x-0.5" />
    </button>
  );
}

type DataAttributes = { [key: `data-${string}`]: string | undefined };

/** The Quick Picks heading row: the name, then (pushed right) the product's controls and Shuffle. On a phone the row
 *  holds the first line and the carousel's page controls the next. */
export function StyleShuffleHeading({
  title,
  controls,
  onShuffle,
  controlsData,
  shuffleData,
}: {
  title: ReactNode;
  // Left of Shuffle (livedocuments' Keep Theme).
  controls?: ReactNode;
  onShuffle: () => void;
  controlsData?: DataAttributes;
  shuffleData?: DataAttributes;
}) {
  return (
    <div className="flex min-w-0 basis-full items-center gap-2 sm:flex-1 sm:basis-auto">
      <h3 className="px-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
        {title}
      </h3>
      <span className="ml-auto flex items-center gap-1.5" {...controlsData}>
        {controls}
        <button
          type="button"
          onClick={onShuffle}
          className="cursor-pointer whitespace-nowrap rounded-md px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          {...shuffleData}
        >
          Shuffle
        </button>
      </span>
    </div>
  );
}
