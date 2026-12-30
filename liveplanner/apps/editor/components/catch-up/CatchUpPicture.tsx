'use client';

// Catch Up's picture of a range (docs/specs/026-plan/catch-up.md "The layout"): the key above the chart, the chart, the
// key below it, then the chosen day's cards, or one kind's across every day while its key is pressed. Mounted afresh
// for each range, so it opens on that range's newest day with changes.
import { useMemo, useState } from 'react';
import {
  CATCH_UP_ABOVE,
  CATCH_UP_BELOW,
  CATCH_UP_GROUP_LABELS,
  cardRef,
  catchUpColumns,
  catchUpKindRows,
  catchUpSpans,
  type CatchUp,
  type CatchUpGroupId,
} from '@liveplanner/items';
import { CATCH_UP_ROWS_FIRST, CatchUpCards, type CatchUpCardsContext } from './CatchUpCards';
import { CatchUpChart, CatchUpChartSkeleton } from './CatchUpChart';
import { CatchUpKey } from './CatchUpKey';
import { columnTitle } from './catch-up-words';

const BELOW_KEYS = [...CATCH_UP_BELOW, 'discussed'] as const;
// A list's heading and each of its rows, and a lone change's larger card with its heading.
const HEADING_PX = 22;
const ROW_PX = 44;
const SINGLE_PX = 128;

export function CatchUpPicture({
  catchUp,
  since,
  phone,
  ctx,
}: {
  catchUp: CatchUp;
  since: number;
  phone: boolean;
  ctx: CatchUpCardsContext;
}) {
  const { now, items, types } = ctx;
  const columns = useMemo(() => catchUpColumns(catchUp, since, now), [catchUp, since, now]);
  // Null until a day is chosen: the newest with anything in it.
  const [day, setDay] = useState<number | null>(null);
  const [kind, setKind] = useState<CatchUpGroupId | null>(null);
  const newest = columns.findLastIndex((c) => c.rows.length > 0);
  const at = day ?? Math.max(0, newest);
  const column = columns[at]!;
  const pickDay = (index: number) => {
    setKind(null);
    setDay(index);
  };
  const pickKind = (next: CatchUpGroupId) => setKind((held) => (held === next ? null : next));
  const rows = useMemo(
    () => (kind ? catchUpKindRows(catchUp, kind) : column.rows),
    [kind, catchUp, column],
  );
  // The list keeps the height of the longest one it can show, so Tools (sized by what it holds) never moves the chart
  // or a key from under the pointer as a day or a key is pressed.
  const longest = Math.max(
    ...columns.map((c) => c.rows.length),
    ...catchUp.groups.map((g) => g.rows.length),
  );
  const listPx =
    catchUp.cards === 1
      ? SINGLE_PX
      : HEADING_PX + Math.min(longest, CATCH_UP_ROWS_FIRST + 1) * ROW_PX;
  const refOf = (itemId: string) => {
    const item = items.get(itemId);
    return item ? cardRef(item, types) : '';
  };
  return (
    <div className="flex flex-col gap-2">
      <CatchUpKey
        label="Moving along"
        kinds={CATCH_UP_ABOVE}
        catchUp={catchUp}
        picked={kind}
        onPick={pickKind}
      />
      <CatchUpChart
        columns={columns}
        picked={kind ? null : at}
        tabStop={at}
        phone={phone}
        refOf={refOf}
        onPick={pickDay}
      />
      <CatchUpKey
        label="Needing a look, and comments"
        kinds={BELOW_KEYS}
        catchUp={catchUp}
        picked={kind}
        onPick={pickKind}
      />
      <div className="mt-2" style={{ minHeight: listPx }} data-catch-up-list="">
        <CatchUpCards
          // Each list opens at its first rows.
          key={kind ?? column.start}
          title={kind ? CATCH_UP_GROUP_LABELS[kind] : columnTitle(column)}
          rows={rows}
          single={catchUp.cards === 1}
          ctx={ctx}
        />
      </div>
    </div>
  );
}

const BONE = 'animate-pulse bg-slate-100 motion-reduce:animate-none dark:bg-white/[0.05]';

/** The picture while its range loads: the same columns, keys and rows in outline, so nothing jumps as it arrives. */
export function CatchUpSkeleton({ since, now }: { since: number; now: number }) {
  return (
    <div aria-hidden className="flex flex-col gap-2" data-catch-up-skeleton="">
      <div className="flex h-7 items-center gap-3 pointer-coarse:h-11">
        <span className={`h-[18px] w-20 rounded ${BONE}`} />
        <span className={`h-[18px] w-14 rounded ${BONE}`} />
      </div>
      <CatchUpChartSkeleton spans={catchUpSpans(since, now)} />
      <div className="flex h-7 items-center pointer-coarse:h-11">
        <span className={`h-[18px] w-24 rounded ${BONE}`} />
      </div>
      <div className="mt-2">
        <span className={`mb-1 block h-5 w-28 rounded ${BONE}`} />
        {[0, 1, 2].map((i) => (
          <div key={i} className="flex h-11 items-center gap-2.5">
            <span className={`size-7 shrink-0 rounded-lg ${BONE}`} />
            <span className={`h-7 flex-1 rounded-md ${BONE}`} />
          </div>
        ))}
      </div>
    </div>
  );
}
