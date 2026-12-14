'use client';

// The roadmap as one list (docs/specs/026-plan/public-roadmap.md "What a visitor sees"): every shown card grouped
// under its column, each row its vote, number, title, chips and a one-line summary. The phone's default view.
import { useId } from 'react';
import type { PublicRoadmapColumn } from '@liveplanner/api-schema';
import { CARD_FOCUS, CardChips, OpenTitle } from './RoadmapCard';
import { ColumnCount, type CardHandlers } from './RoadmapColumn';
import { Dot, SURFACE } from './roadmap-ui';
import { VoteButton } from './VoteButton';

function ListGroup({ column, handlers }: { column: PublicRoadmapColumn; handlers: CardHandlers }) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} data-roadmap-column="">
      <header className="mb-2 flex items-center gap-2 px-1">
        <Dot color={column.color} className="size-2.5" />
        <h2 id={headingId} className="text-[14px] font-semibold text-slate-800 dark:text-slate-100">
          {column.name}
        </h2>
        <ColumnCount count={column.count} />
      </header>
      <ul
        className={`divide-y divide-slate-200/80 overflow-hidden rounded-xl dark:divide-slate-700/70 ${SURFACE}`}
      >
        {column.cards.map((card) => (
          <li
            key={card.id}
            className={`relative flex items-center gap-3 px-3.5 py-3 transition-colors hover:bg-[color-mix(in_srgb,var(--form-accent)_5%,transparent)] ${CARD_FOCUS} ring-inset`}
            data-roadmap-card={card.id}
          >
            {handlers.voting ? (
              <VoteButton
                size="row"
                title={card.title}
                votes={card.votes ?? 0}
                voted={card.voted === true}
                pending={handlers.pending.has(card.id)}
                onVote={(up) => handlers.onVote(card.id, up)}
              />
            ) : null}
            <div className="min-w-0 flex-1">
              <h3 className="text-[15px] font-semibold leading-snug text-slate-900 dark:text-slate-50">
                <OpenTitle card={card} onOpen={() => handlers.onOpen(card.id)} />
              </h3>
              {card.summary ? (
                <p className="mt-0.5 truncate text-[13px] text-slate-600 dark:text-slate-300">
                  {card.summary}
                </p>
              ) : null}
            </div>
            <CardChips card={card} className="hidden max-w-[40%] justify-end md:flex" />
          </li>
        ))}
      </ul>
    </section>
  );
}

export function RoadmapListView({
  columns,
  handlers,
}: {
  columns: readonly PublicRoadmapColumn[];
  handlers: CardHandlers;
}) {
  const groups = columns.filter((c) => c.cards.length > 0);
  return (
    <div className="flex w-full flex-col gap-6">
      {groups.map((column, i) => (
        <ListGroup key={`${i}-${column.name}`} column={column} handlers={handlers} />
      ))}
    </div>
  );
}
