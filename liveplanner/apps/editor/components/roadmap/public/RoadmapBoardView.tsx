'use client';

// The roadmap as a board (docs/specs/026-plan/public-roadmap.md "What a visitor sees"): the chosen columns side by
// side from a small screen up, scrolling sideways when they outgrow it. On a phone one column shows at a time, picked
// from a row of pills with their counts, so no one scrolls past a whole column to reach the next.
import { useState } from 'react';
import type { PublicRoadmapColumn } from '@liveplanner/api-schema';
import { RoadmapColumn, type CardHandlers } from './RoadmapColumn';
import { Dot } from './roadmap-ui';

export function RoadmapBoardView({
  columns,
  filtering,
  handlers,
}: {
  columns: readonly PublicRoadmapColumn[];
  filtering: boolean;
  handlers: CardHandlers;
}) {
  const [picked, setPicked] = useState(0);
  const at = Math.min(picked, Math.max(0, columns.length - 1));
  return (
    <>
      {columns.length > 1 ? (
        <div
          role="tablist"
          aria-label="Columns"
          className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-3 sm:hidden"
        >
          {columns.map((column, i) => (
            <button
              key={`${i}-${column.name}`}
              type="button"
              role="tab"
              aria-selected={i === at}
              onClick={() => setPicked(i)}
              className={`inline-flex h-9 shrink-0 cursor-pointer items-center gap-2 rounded-full border px-3.5 text-[13px] font-semibold transition-colors ${
                i === at
                  ? 'border-transparent bg-[var(--form-accent)] text-[var(--form-on-accent)]'
                  : 'border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
              }`}
            >
              {i === at ? null : <Dot color={column.color} />}
              <span className="text-optical-line">{column.name}</span>
              <span className="text-optical-line tabular-nums opacity-75">{column.count}</span>
            </button>
          ))}
        </div>
      ) : null}
      <div className="-mx-4 overflow-x-auto px-4 pb-2 pt-px sm:-mx-6 sm:px-6">
        {/* Columns share the width when they fit (300 to 440 px each) and scroll sideways when they do not. */}
        <div
          className="flex flex-col gap-4 sm:grid sm:grid-flow-col sm:items-start"
          style={{ gridAutoColumns: 'minmax(300px, 440px)' }}
        >
          {columns.map((column, i) => (
            <RoadmapColumn
              key={`${i}-${column.name}`}
              column={column}
              filtering={filtering}
              handlers={handlers}
              className={i === at ? '' : 'max-sm:hidden'}
            />
          ))}
        </div>
      </div>
    </>
  );
}
