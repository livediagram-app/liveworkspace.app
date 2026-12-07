'use client';

// One chosen column on a public roadmap (docs/specs/026-plan/public-roadmap.md "What a visitor sees"): a bar in its
// board colour, its name and card count, then its cards, or "Nothing here yet." (or, while the toolbar filters, "No
// matches here."). The count is the column's whole number, so it can read more than the 200 cards drawn.
import { useId } from 'react';
import type { PublicRoadmapColumn } from '@liveplanner/api-schema';
import { RoadmapCard } from './RoadmapCard';
import { Dot, dotColor } from './roadmap-ui';

export type CardHandlers = {
  voting: boolean;
  pending: ReadonlySet<string>;
  onVote: (cardId: string, up: boolean) => void;
  onOpen: (cardId: string) => void;
};

export function ColumnCount({ count }: { count: number }) {
  return (
    <>
      <span
        aria-hidden
        className="rounded-full bg-slate-900/[0.06] px-2 py-0.5 text-[12px] font-semibold tabular-nums text-slate-600 dark:bg-white/10 dark:text-slate-300"
      >
        <span className="text-optical-line">{count}</span>
      </span>
      <span className="sr-only">{`${count} ${count === 1 ? 'idea' : 'ideas'}`}</span>
    </>
  );
}

export function RoadmapColumn({
  column,
  filtering,
  handlers,
  className = '',
}: {
  column: PublicRoadmapColumn;
  filtering: boolean;
  handlers: CardHandlers;
  className?: string;
}) {
  const headingId = useId();
  return (
    <section
      aria-labelledby={headingId}
      className={`relative flex min-w-0 flex-col gap-3 overflow-hidden rounded-2xl bg-white/60 p-3 pt-4 ring-1 ring-slate-900/[0.06] backdrop-blur-sm dark:bg-slate-900/60 dark:ring-white/[0.08] ${className}`}
      data-roadmap-column=""
    >
      {/* The column's colour as a faint wash over the panel. */}
      <span
        aria-hidden
        className="absolute inset-0 -z-0 opacity-[0.06] dark:opacity-[0.1]"
        style={{ background: dotColor(column.color) }}
      />
      <span
        aria-hidden
        className="absolute inset-x-0 top-0 h-1.5"
        style={{ background: dotColor(column.color) }}
      />
      <header className="relative flex items-center gap-2 px-1">
        <Dot color={column.color} className="size-2.5" />
        <h2
          id={headingId}
          className="min-w-0 flex-1 truncate text-[14px] font-semibold text-slate-800 dark:text-slate-100"
        >
          {column.name}
        </h2>
        <ColumnCount count={column.count} />
      </header>
      {column.cards.length === 0 ? (
        <p className="relative rounded-xl border border-dashed border-slate-300 px-3 py-8 text-center text-[13px] text-slate-500 dark:border-slate-700 dark:text-slate-400">
          {filtering ? 'No matches here.' : 'Nothing here yet.'}
        </p>
      ) : (
        <ul className="relative flex flex-col gap-2.5">
          {column.cards.map((card) => (
            <RoadmapCard
              key={card.id}
              card={card}
              voting={handlers.voting}
              pending={handlers.pending.has(card.id)}
              onVote={(up) => handlers.onVote(card.id, up)}
              onOpen={() => handlers.onOpen(card.id)}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
