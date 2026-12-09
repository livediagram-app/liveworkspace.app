'use client';

// The set-up's live queue (docs/specs/026-plan/session-tabs.md "Making one"): the pane beside the set-up (the Queue tab
// on a phone), the bar a narrower window folds it into, the list of cards both draw (as the session's sidebar draws
// them, a kind's pill at a row's end, Stand-up's under each person) and what it says with no card to list.
import type { ReactNode } from 'react';
import {
  typeIn,
  type Item,
  type ItemTypeDef,
  type SessionOutcome,
  type StandupPerson,
} from '@liveplanner/items';
import { ChevronRightIcon } from '@liveplanner/ui';
import { Button } from '@liveworkspace/ui';
import { cardRefIn } from '@/components/plan/card-ref';
import { SessionRowFace } from '../SessionSidebar';
import { personName } from '../standup/standup-words';
import { SETUP_HINT } from './SetupGroup';
import { SETUP_QUEUE_PREVIEW_MAX, countWord } from './setup-words';

const PILL =
  'inline-flex h-5 min-w-6 shrink-0 items-center justify-center rounded-full bg-brand-50 px-1.5 text-[11px] font-bold tabular-nums text-brand-800 dark:bg-brand-500/15 dark:text-brand-100';

// The cards to list: the decided ones first (Session Settings), then those still to go, or a Stand-up's people.
export type QueueRows = {
  decided: readonly Item[];
  toGo: readonly Item[];
  outcomeOf: (id: string) => SessionOutcome | undefined;
  people?: readonly StandupPerson[] | undefined;
};

export function QueueList({
  rows,
  types,
  aside,
  more,
}: {
  rows: QueueRows;
  types: readonly ItemTypeDef[];
  aside?: ((item: Item) => ReactNode) | undefined;
  // Words after "and N more" (where later cards join).
  more: string;
}) {
  const refOf = cardRefIn(types);
  // A Stand-up walks person by person, so its rows run and count in that order.
  const all = rows.people ? rows.people.flatMap((p) => p.cards) : [...rows.decided, ...rows.toGo];
  const shown = all.slice(0, SETUP_QUEUE_PREVIEW_MAX);
  const rest = all.length - shown.length;
  const placeOf = new Map<string, number>();
  for (const c of all) if (!rows.outcomeOf(c.id)) placeOf.set(c.id, placeOf.size + 1);
  const row = (item: Item, place: number) => (
    <li
      key={item.id}
      data-queue-row={item.id}
      className={`relative flex min-h-11 items-center gap-2.5 border-t border-slate-100 py-1.5 pl-3 pr-2.5 first:border-t-0 dark:border-slate-800 ${
        rows.outcomeOf(item.id) ? 'opacity-70' : ''
      }`}
    >
      <SessionRowFace
        item={item}
        place={place}
        refText={refOf(item)}
        colour={typeIn(types, item.type).color}
        outcome={rows.outcomeOf(item.id)}
        aside={aside?.(item)}
      />
    </li>
  );
  const shownIds = new Set(shown.map((i) => i.id));
  return (
    <>
      {rows.people ? (
        <ol className="flex flex-col gap-2" aria-label="Queued people" data-queue-list="people">
          {rows.people.map((p) => {
            const cards = p.cards.filter((c) => shownIds.has(c.id));
            return cards.length ? (
              <li key={p.key} className="flex flex-col gap-1">
                <span className="flex items-baseline justify-between px-1 text-[12px] font-semibold text-slate-700 dark:text-slate-200">
                  {personName(p.person)}
                  <span className="font-normal tabular-nums text-slate-500 dark:text-slate-400">
                    {countWord(p.cards.length, 'card', 'cards')}
                  </span>
                </span>
                <ol className="overflow-hidden rounded-[10px] border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900">
                  {cards.map((c) => row(c, placeOf.get(c.id) ?? 0))}
                </ol>
              </li>
            ) : null;
          })}
        </ol>
      ) : (
        <ol
          aria-label="Queued cards"
          data-queue-list="cards"
          className="overflow-hidden rounded-[10px] border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900"
        >
          {shown.map((item, at) => row(item, at - rows.decided.length + 1))}
        </ol>
      )}
      <p className={SETUP_HINT}>{rest > 0 ? `and ${rest} more. ${more}` : more}</p>
    </>
  );
}

// What the queue reads in large type, and its lines.
export type QueueHead = {
  count: number;
  noun: [one: string, many: string];
  // Sprint Planning's points, then against the capacity ("41", "of 30 points").
  points?: [total: number, rest: string] | undefined;
  line: string;
  decided: number;
};

export function QueuePane({
  head,
  settings,
  empty,
  counted = true,
  children,
}: {
  head: QueueHead;
  settings: boolean;
  // What it says with nothing to list, in the list's place.
  empty: ReactNode | null;
  // Nothing picked yet (or no card types): the count and its lines wait for picks.
  counted?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3.5" data-queue-pane="">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-[14px] font-bold text-slate-900 dark:text-slate-50">Queue</h3>
        {settings && head.decided ? (
          <span className={PILL}>{head.decided} decided</span>
        ) : (
          <span className={SETUP_HINT}>Live as you pick</span>
        )}
      </div>
      {counted ? (
        <div className="flex flex-wrap items-baseline gap-x-2.5" data-queue-count={head.count}>
          <span className="text-[34px] font-extrabold leading-none tracking-tight tabular-nums text-slate-900 dark:text-slate-50">
            {head.count}
          </span>
          <span className="text-[15px] font-semibold text-slate-800 dark:text-slate-100">
            {head.count === 1 ? head.noun[0] : head.noun[1]}
            {settings ? ' to go' : ''}
          </span>
          {head.points ? (
            <span className="ml-auto text-[15px] font-bold tabular-nums text-slate-900 dark:text-slate-50">
              {head.points[0]}{' '}
              <span className="font-medium text-slate-500 dark:text-slate-400">
                {head.points[1]}
              </span>
            </span>
          ) : null}
        </div>
      ) : null}
      {counted && head.line ? <p className={`${SETUP_HINT} -mt-2`}>{head.line}</p> : null}
      {empty ?? children}
    </div>
  );
}

// The empty queue: nothing picked yet, or picks that match no card, with the stage to add and Start Anyway's promise.
export function QueueEmpty({
  title,
  line,
  add,
}: {
  title: string;
  line: string;
  // The fullest unticked stage, offered to tick.
  add?: { label: string; onAdd: () => void } | undefined;
}) {
  return (
    <div
      className="flex flex-1 flex-col items-center justify-center gap-2.5 rounded-[10px] px-4 py-6 text-center"
      data-queue-empty=""
    >
      <svg aria-hidden width="64" height="48" viewBox="0 0 64 48" fill="none">
        <rect
          x="6"
          y="10"
          width="40"
          height="30"
          rx="6"
          strokeDasharray="4 4"
          className="stroke-slate-300 dark:stroke-slate-600"
        />
        <rect
          x="18"
          y="4"
          width="40"
          height="30"
          rx="6"
          className="fill-white stroke-brand-200 dark:fill-slate-900 dark:stroke-brand-800"
        />
        <path
          d="M28 16h20M28 22h12"
          strokeWidth="2"
          strokeLinecap="round"
          className="stroke-brand-600 dark:stroke-brand-300"
        />
      </svg>
      <p className="text-[14px] font-bold text-slate-900 dark:text-slate-50">{title}</p>
      <p className={`${SETUP_HINT} max-w-[17rem]`}>{line}</p>
      {add ? (
        <Button variant="secondary" size="sm" onClick={add.onAdd} data-queue-add="">
          {add.label}
        </Button>
      ) : null}
    </div>
  );
}

// A narrower window's queue: a bar at the set-up's foot saying what it holds, opening the list in place.
export function QueueBar({
  open,
  onToggle,
  decided,
  line,
  refs,
  listId,
  children,
}: {
  open: boolean;
  onToggle: () => void;
  // Session Settings: how many cards are decided.
  decided: number;
  line: string;
  // The first cards' numbers.
  refs: string;
  listId: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2" data-queue-bar="">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={listId}
        onClick={onToggle}
        className="flex min-h-[3.25rem] w-full cursor-pointer items-center gap-3 rounded-[10px] border border-slate-200 bg-slate-50 px-3.5 text-left text-[13px] text-slate-800 transition-colors hover:border-slate-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-100 dark:hover:border-slate-600"
      >
        <span
          aria-hidden
          className={`flex shrink-0 text-slate-500 transition-transform duration-micro ${open ? 'rotate-90' : ''}`}
        >
          <ChevronRightIcon size={14} />
        </span>
        <b className="font-bold">Queue</b>
        {decided ? <span className={PILL}>{decided} decided</span> : null}
        <span className="min-w-0 truncate tabular-nums">{line}</span>
        <span className="ml-auto shrink-0 truncate text-slate-500 max-md:hidden dark:text-slate-400">
          {refs}
        </span>
      </button>
      {open ? (
        <div
          id={listId}
          className="scrollbar-slim flex max-h-[40vh] flex-col gap-2 overflow-y-auto"
        >
          {children}
        </div>
      ) : null}
    </div>
  );
}
