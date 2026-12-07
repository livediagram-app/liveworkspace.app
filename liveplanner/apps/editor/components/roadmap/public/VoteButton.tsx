'use client';

// A card's upvote (docs/specs/026-plan/public-roadmap.md "Upvotes"): its count, pressed when this browser votes for
// it, in the roadmap's accent. `card` is the tall button on a card's edge, `row` the short one on a list row, `large`
// the idea view's. A vote on its way waits; the count is read out politely.
import { Glyph } from './roadmap-ui';

type VoteButtonProps = {
  title: string;
  votes: number;
  voted: boolean;
  pending: boolean;
  onVote: (up: boolean) => void;
  size?: 'card' | 'row' | 'large';
  className?: string;
};

const SHAPES = {
  card: 'h-14 w-12 flex-col gap-0 rounded-lg text-[13px]',
  row: 'h-9 min-w-[3.5rem] gap-1 rounded-full px-3 text-[13px]',
  large: 'h-11 gap-2 rounded-lg px-4 text-[15px]',
};

export function VoteButton({
  title,
  votes,
  voted,
  pending,
  onVote,
  size = 'card',
  className = '',
}: VoteButtonProps) {
  const noun = votes === 1 ? 'vote' : 'votes';
  return (
    <button
      type="button"
      aria-pressed={voted}
      aria-label={`${voted ? 'Remove your vote for' : 'Vote for'} ${title}, ${votes} ${noun}`}
      disabled={pending}
      onClick={(e) => {
        // A vote never opens the card it sits on.
        e.stopPropagation();
        onVote(!voted);
      }}
      data-roadmap-vote=""
      className={`relative z-10 inline-flex shrink-0 cursor-pointer items-center justify-center border font-semibold tabular-nums transition-[background-color,border-color,color,transform] active:scale-95 disabled:cursor-wait focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--form-accent)] focus-visible:ring-offset-1 dark:focus-visible:ring-offset-slate-900 ${SHAPES[size]} ${
        voted
          ? 'border-transparent bg-[var(--form-accent)] text-[var(--form-on-accent)] shadow-sm'
          : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-[var(--form-accent)] hover:bg-[color-mix(in_srgb,var(--form-accent)_8%,white)] hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-[color-mix(in_srgb,var(--form-accent)_18%,#1e293b)] dark:hover:text-white'
      } ${className}`}
    >
      {size === 'large' ? <Glyph.upLarge /> : <Glyph.up />}
      <span aria-live="polite">{votes}</span>
      {size === 'large' ? <span>{voted ? 'Voted' : 'Upvote'}</span> : null}
    </button>
  );
}
