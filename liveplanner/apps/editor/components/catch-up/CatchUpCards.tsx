'use client';

// The cards under Catch Up's chart (docs/specs/026-plan/catch-up.md "The day's cards"): a heading with its count, then a
// row a card, the first eight until Show All; a lone change is one larger card. Each is one button that opens the card.
import { useEffect, useId, useRef, useState } from 'react';
import { Button } from '@liveworkspace/ui';
import {
  cardRef,
  itemTitle,
  type CatchUpGroupId,
  type CatchUpKindRow,
  type CatchUpPerson,
  type Item,
  type ItemTypeDef,
} from '@liveplanner/items';
import { PersonDisc } from '@/components/plan/PersonDisc';
import type { ActivityContext } from '@/components/plan/threads/activity-words';
import { KIND_TINT, NoteIcon } from './catch-up-kinds';
import { cardsWords, noteWords, rowName, rowParts } from './catch-up-words';

/** The rows a list shows before Show All (DEFAULTS D198). */
export const CATCH_UP_ROWS_FIRST = 8;
const FACES_MAX = 3;

// What the band over a single change says happened (a flagged card's says Flagged).
const HAPPENED: Readonly<Record<CatchUpGroupId, string>> = {
  overdue: 'Now Overdue',
  back: 'Moved Back',
  finished: 'Finished',
  new: 'New',
  discussed: 'Discussed',
  other: 'Changed',
};

/** What every row is drawn from. */
export type CatchUpCardsContext = {
  items: ReadonlyMap<string, Item>;
  types: readonly ItemTypeDef[];
  words: ActivityContext;
  now: number;
  onOpen: (itemId: string) => void;
};

function Faces({ who }: { who: readonly CatchUpPerson[] }) {
  if (who.length === 0) return null;
  return (
    <span aria-hidden className="flex shrink-0 -space-x-1" data-catch-up-faces="">
      {who.slice(0, FACES_MAX).map((p) => (
        <span key={p.name} className="flex rounded-full ring-2 ring-white dark:ring-slate-900">
          <PersonDisc person={{ id: p.id ?? '', name: p.name, color: p.color }} />
        </span>
      ))}
    </span>
  );
}

const PRESS =
  'w-full min-w-0 cursor-pointer text-left transition-colors duration-micro focus-visible:outline-2 focus-visible:outline-brand-600 motion-reduce:transition-none dark:focus-visible:outline-brand-300';

function CardButton({
  row,
  item,
  large,
  ctx,
}: {
  row: CatchUpKindRow;
  item: Item;
  large: boolean;
  ctx: CatchUpCardsContext;
}) {
  const { types, now } = ctx;
  const ref = cardRef(item, types);
  const title = itemTitle(item) || 'Untitled card';
  const note = noteWords(
    row.note,
    { ...ctx.words, type: types.find((t) => t.id === item.type) },
    now,
  );
  const press = {
    type: 'button',
    onClick: () => ctx.onOpen(row.itemId),
    'aria-label': rowName(ref, title, row, note, now),
    'data-catch-up-row': row.itemId,
  } as const;
  const second = rowParts(ref, row, note, now).join(' · ');
  if (large)
    return (
      <button
        {...press}
        data-catch-up-single=""
        className={`${PRESS} overflow-hidden rounded-xl border border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50 focus-visible:outline-offset-1 active:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/60 dark:hover:border-slate-600 dark:hover:bg-slate-800 dark:active:bg-slate-700/70`}
      >
        <span
          className={`flex h-8 items-center gap-1.5 border-b px-3 text-[12px] font-semibold ${KIND_TINT[row.kind]}`}
        >
          <NoteIcon kind={row.kind} note={row.note} size={14} />
          {row.note.kind === 'flagged' ? 'Flagged' : HAPPENED[row.kind]}
        </span>
        <span className="flex items-center gap-3 px-3 py-3">
          <span className="min-w-0 flex-1">
            <span className="line-clamp-2 text-[14px] font-semibold leading-snug text-slate-900 dark:text-slate-100">
              {title}
            </span>
            <span className="mt-1 block text-[12px] leading-snug text-slate-600 dark:text-slate-300">
              {second}
            </span>
          </span>
          <Faces who={row.who} />
        </span>
      </button>
    );
  return (
    <button
      {...press}
      className={`${PRESS} flex min-h-11 items-center gap-2.5 rounded-lg px-2 py-1 hover:bg-slate-100 focus-visible:-outline-offset-2 active:bg-slate-200/70 dark:hover:bg-white/[0.06] dark:active:bg-white/[0.1]`}
    >
      <span
        aria-hidden
        className={`flex size-7 shrink-0 items-center justify-center rounded-lg border ${KIND_TINT[row.kind]}`}
      >
        <NoteIcon kind={row.kind} note={row.note} size={15} />
      </span>
      <span className="min-w-0 flex-1 leading-snug">
        <span className="block truncate text-[13px] font-medium text-slate-800 dark:text-slate-100">
          {title}
        </span>
        <span className="block truncate text-[12px] text-slate-600 dark:text-slate-400">
          {second}
        </span>
      </span>
      <Faces who={row.who} />
    </button>
  );
}

export function CatchUpCards({
  title,
  rows,
  single,
  ctx,
}: {
  title: string;
  rows: readonly CatchUpKindRow[];
  /** The range holds one card: it is drawn larger, under a band naming what happened. */
  single: boolean;
  ctx: CatchUpCardsContext;
}) {
  const [all, setAll] = useState(false);
  const list = useRef<HTMLUListElement>(null);
  const headingId = useId();
  // Show All goes as it is pressed, so the keyboard moves on to the first row it added.
  useEffect(() => {
    if (!all) return;
    list.current?.children[CATCH_UP_ROWS_FIRST]?.querySelector('button')?.focus({
      preventScroll: true,
    });
  }, [all]);
  // One row over the first few is shown rather than hidden behind a button as tall.
  const cut = !all && rows.length > CATCH_UP_ROWS_FIRST + 1;
  const shown = cut ? rows.slice(0, CATCH_UP_ROWS_FIRST) : rows;
  return (
    <section aria-labelledby={headingId} data-catch-up-cards="">
      <h3
        id={headingId}
        className="mb-1 flex items-baseline gap-2 text-[13px] font-semibold text-slate-800 dark:text-slate-100"
      >
        {title}{' '}
        <span className="text-[12px] font-normal text-slate-600 dark:text-slate-400">
          {cardsWords(rows.length)}
        </span>
      </h3>
      {rows.length === 0 ? (
        <p className="py-3 text-[12.5px] text-slate-600 dark:text-slate-400">
          Nothing changed then.
        </p>
      ) : (
        <ul ref={list} className={single ? 'mt-2' : '-mx-2 flex flex-col'}>
          {shown.map((row) => {
            const item = ctx.items.get(row.itemId);
            return item ? (
              <li
                key={row.itemId}
                // A long list's rows off screen are not laid out or painted.
                className={
                  all ? '[contain-intrinsic-size:auto_44px] [content-visibility:auto]' : ''
                }
              >
                <CardButton row={row} item={item} large={single} ctx={ctx} />
              </li>
            ) : null;
          })}
        </ul>
      )}
      {cut ? (
        <Button
          variant="ghost"
          size="xs"
          onClick={() => setAll(true)}
          className="mt-1 w-full pointer-coarse:min-h-11"
        >
          {`Show All ${rows.length}`}
        </Button>
      ) : null}
    </section>
  );
}
