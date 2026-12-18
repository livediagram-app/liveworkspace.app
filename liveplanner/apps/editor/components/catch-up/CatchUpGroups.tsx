'use client';

// Catch Up's groups (docs/specs/026-plan/catch-up.md "The groups"): each a section under its heading and count, its
// rows newest first; Other Changes folded under a disclosure until opened. A row is one button naming the card, what
// happened, who and when, and opens the card.
import { useId, useState } from 'react';
import { lucideGlyph } from '@liveworkspace/ui';
import { lucideChevronRight } from '@liveworkspace/icons/lucide';
import {
  CATCH_UP_GROUP_LABELS,
  cardRef,
  itemTitle,
  type CatchUp,
  type CatchUpGroupId,
  type CatchUpRow,
  type Item,
  type ItemTypeDef,
} from '@liveplanner/items';
import type { ActivityContext } from '@/components/plan/threads/activity-words';
import { noteWords, rowName, whenWords, whoWords } from './catch-up-words';

const Chevron = lucideGlyph(lucideChevronRight, 14);

// Each group's dot: the status phases' own hues where one fits (Done green), else a quiet tone of its meaning.
const DOT: Readonly<Record<CatchUpGroupId, string>> = {
  finished: 'bg-emerald-500',
  new: 'bg-brand-500',
  back: 'bg-amber-500',
  overdue: 'bg-rose-500',
  discussed: 'bg-sky-500',
  other: 'bg-slate-400',
};

const HEADING =
  'flex items-center gap-2 text-[12.5px] font-semibold text-slate-700 dark:text-slate-300';

function Row({
  row,
  item,
  types,
  words,
  now,
  onOpen,
}: {
  row: CatchUpRow;
  item: Item;
  types: readonly ItemTypeDef[];
  words: ActivityContext;
  now: number;
  onOpen: (id: string) => void;
}) {
  const ref = cardRef(item, types);
  const title = itemTitle(item);
  const note = noteWords(row.note, { ...words, type: types.find((t) => t.id === item.type) });
  const who = whoWords(row.who);
  return (
    <li>
      <button
        type="button"
        onClick={() => onOpen(row.itemId)}
        aria-label={rowName(ref, title, row, note, now)}
        data-catch-up-row={row.itemId}
        className="group flex w-full min-w-0 flex-col gap-0.5 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-brand-600 active:bg-slate-200/70 dark:hover:bg-white/[0.06] dark:active:bg-white/[0.1]"
      >
        <span className="flex min-w-0 items-baseline gap-1.5 text-[13px] leading-snug">
          {ref ? (
            <span className="shrink-0 font-mono text-[11.5px] text-slate-500 dark:text-slate-400">
              {ref}
            </span>
          ) : null}
          <span className="min-w-0 truncate font-medium text-slate-800 dark:text-slate-100">
            {title || 'Untitled card'}
          </span>
        </span>
        <span className="flex min-w-0 items-center gap-1.5 text-[12px] text-slate-600 dark:text-slate-400">
          <span className="min-w-0 truncate">{note}</span>
          {who ? (
            <>
              <span aria-hidden>·</span>
              <span className="shrink-0 truncate">{who}</span>
            </>
          ) : null}
          <span aria-hidden>·</span>
          <time className="shrink-0" dateTime={new Date(row.at).toISOString()}>
            {whenWords(row.at, now)}
          </time>
        </span>
      </button>
    </li>
  );
}

export function CatchUpGroups({
  catchUp,
  items,
  types,
  words,
  now,
  onOpen,
}: {
  catchUp: CatchUp;
  items: ReadonlyMap<string, Item>;
  types: readonly ItemTypeDef[];
  words: ActivityContext;
  now: number;
  onOpen: (id: string) => void;
}) {
  const [otherOpen, setOtherOpen] = useState(false);
  const base = useId();
  return (
    <div className="flex flex-col gap-4">
      {catchUp.groups.map((group) => {
        const headingId = `${base}-${group.id}`;
        const listId = `${base}-${group.id}-list`;
        const folded = group.id === 'other';
        const rows = (
          <ul id={listId} className="-mx-1 mt-1 flex flex-col gap-0.5">
            {group.rows.map((row) => {
              const item = items.get(row.itemId);
              return item ? (
                <Row
                  key={row.itemId}
                  row={row}
                  item={item}
                  types={types}
                  words={words}
                  now={now}
                  onOpen={onOpen}
                />
              ) : null;
            })}
          </ul>
        );
        const label = CATCH_UP_GROUP_LABELS[group.id];
        return (
          <section key={group.id} aria-labelledby={headingId} data-catch-up-group={group.id}>
            <h3 id={headingId} className={HEADING}>
              {folded ? (
                <button
                  type="button"
                  aria-expanded={otherOpen}
                  aria-controls={listId}
                  onClick={() => setOtherOpen((o) => !o)}
                  className="-mx-1 flex items-center gap-2 rounded-md px-1 py-0.5 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-brand-600 dark:hover:bg-white/[0.06]"
                >
                  <span
                    aria-hidden
                    className={`text-slate-500 transition-transform motion-reduce:transition-none ${otherOpen ? 'rotate-90' : ''}`}
                  >
                    <Chevron />
                  </span>
                  <span aria-hidden className={`h-2 w-2 rounded-full ${DOT[group.id]}`} />
                  {label}
                  <span className="font-normal text-slate-500 dark:text-slate-400">
                    {group.rows.length}
                  </span>
                </button>
              ) : (
                <>
                  <span aria-hidden className={`h-2 w-2 rounded-full ${DOT[group.id]}`} />
                  {label}
                  <span className="font-normal text-slate-500 dark:text-slate-400">
                    {group.rows.length}
                  </span>
                </>
              )}
            </h3>
            {folded && !otherOpen ? null : rows}
          </section>
        );
      })}
    </div>
  );
}
