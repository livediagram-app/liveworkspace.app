'use client';

// One card on a public roadmap (docs/specs/026-plan/public-roadmap.md "What a visitor sees"): its vote, number,
// title, a two-line summary, its type, labels and dates, each only when the roadmap sends it. The whole card opens the
// idea view: its title is the button, stretched over the card, so the vote stays a button of its own beside it.
import type { PublicRoadmapCard } from '@liveplanner/api-schema';
import { DAY_MONTH_YEAR } from '@liveworkspace/ui/date-format';
import { Glyph, SURFACE } from './roadmap-ui';
import { VoteButton } from './VoteButton';

// A card's day (`YYYY-MM-DD`) as the reader's calendar shows it: built as a local date, so no time zone moves it.
export function roadmapDay(day: string): string {
  const [y = 0, m = 1, d = 1] = day.split('-').map(Number);
  return DAY_MONTH_YEAR.format(new Date(y, m - 1, d));
}

/** The card's number as people see it: its type's prefix and number ("P-12"), else "#12". */
export const cardNumber = (card: PublicRoadmapCard): string | null =>
  card.number === undefined ? null : (card.ref ?? `#${card.number}`);

/** A card's type (in its colour) and labels, as chips. */
export function CardChips({
  card,
  className = '',
}: {
  card: PublicRoadmapCard;
  className?: string;
}) {
  if (!card.type && !card.labels?.length) return null;
  return (
    <ul className={`flex flex-wrap gap-1 ${className}`} aria-label="Type and labels">
      {card.type ? (
        <li className="inline-flex max-w-full items-center gap-1.5 truncate rounded-full bg-slate-900/[0.05] px-2 py-0.5 text-[11px] font-semibold text-slate-700 dark:bg-white/10 dark:text-slate-200">
          <span
            aria-hidden
            className="size-1.5 shrink-0 rounded-full dark:ring-1 dark:ring-white/50"
            style={{ background: card.typeColor ?? 'currentColor' }}
          />
          {card.type}
        </li>
      ) : null}
      {(card.labels ?? []).map((label, i) => (
        <li
          key={`${i}-${label}`}
          className="max-w-full truncate rounded-full bg-[color-mix(in_srgb,var(--form-accent)_13%,transparent)] px-2 py-0.5 text-[11px] font-medium text-slate-700 dark:bg-[color-mix(in_srgb,var(--form-accent)_24%,transparent)] dark:text-slate-100"
        >
          {label}
        </li>
      ))}
    </ul>
  );
}

/** A card's dates, when the roadmap sends them. */
export function CardDates({
  card,
  className = '',
}: {
  card: PublicRoadmapCard;
  className?: string;
}) {
  if (!card.start && !card.due) return null;
  return (
    <p
      className={`flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[12px] text-slate-500 dark:text-slate-400 ${className}`}
    >
      <Glyph.calendar />
      {card.start ? <span>Starts {roadmapDay(card.start)}</span> : null}
      {card.due ? <span>Target {roadmapDay(card.due)}</span> : null}
    </p>
  );
}

export type CardProps = {
  card: PublicRoadmapCard;
  voting: boolean;
  // A vote for this card is on its way: the button waits.
  pending: boolean;
  onVote: (up: boolean) => void;
  onOpen: () => void;
};

/** The title as the button that opens the card, stretched over the whole card. */
export function OpenTitle({ card, onOpen }: { card: PublicRoadmapCard; onOpen: () => void }) {
  const number = cardNumber(card);
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-haspopup="dialog"
      className="cursor-pointer text-left [overflow-wrap:anywhere] after:absolute after:inset-0 after:rounded-[inherit] after:content-[''] focus-visible:outline-none"
    >
      {number ? (
        <span className="mr-1.5 font-medium tabular-nums text-slate-500 dark:text-slate-400">
          {number}
        </span>
      ) : null}
      {number ? ' ' : null}
      {card.title}
    </button>
  );
}

/** The ring a card shows while its title button has the keyboard's focus. */
export const CARD_FOCUS =
  'has-[button[aria-haspopup]:focus-visible]:ring-2 has-[button[aria-haspopup]:focus-visible]:ring-[var(--form-accent)]';

export function RoadmapCard({ card, voting, pending, onVote, onOpen }: CardProps) {
  return (
    <li
      className={`relative flex gap-3 rounded-xl p-3.5 shadow-[0_1px_2px_rgb(15_23_42/0.04)] transition-[box-shadow,border-color,transform] hover:-translate-y-px hover:border-[color-mix(in_srgb,var(--form-accent)_45%,transparent)] hover:shadow-[0_8px_20px_-8px_rgb(15_23_42/0.22)] motion-reduce:hover:translate-y-0 ${CARD_FOCUS} ${SURFACE}`}
      data-roadmap-card={card.id}
    >
      {voting ? (
        <VoteButton
          title={card.title}
          votes={card.votes ?? 0}
          voted={card.voted === true}
          pending={pending}
          onVote={onVote}
        />
      ) : null}
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <h3 className="text-[15px] font-semibold leading-snug text-slate-900 dark:text-slate-50">
          <OpenTitle card={card} onOpen={onOpen} />
        </h3>
        {card.summary ? (
          <p className="line-clamp-2 text-[13px] leading-relaxed text-slate-600 [overflow-wrap:anywhere] dark:text-slate-300">
            {card.summary}
          </p>
        ) : null}
        <CardChips card={card} className="mt-0.5" />
        <CardDates card={card} />
      </div>
    </li>
  );
}
