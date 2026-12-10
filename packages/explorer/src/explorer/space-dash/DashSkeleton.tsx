// What a space's Dashboard draws while it loads (liveworkspace/docs/specs/004-index/one-explorer.md "A space's
// Dashboard"): each card in its own shape (rows, tiles, a bar, faces), never a spinner. The whole stands in while the
// Dashboard's code lands (lazy-panes.ts), and each widget draws its own part while its read is out.

import type { ReactNode } from 'react';
import { SKELETON } from '../../ui/classes';
import {
  DASH_CARD,
  STAT_CELL,
  WIDGET_COLUMN,
  WIDGET_FULL,
  WIDGETS_GRID,
  statsGrid,
} from './DashCard';

/** A stat card's placeholder: its label, a number and its line. */
export function StatSkeleton() {
  return (
    <div aria-hidden className={`${DASH_CARD} gap-2 !py-3.5 ${STAT_CELL}`}>
      <span className={`h-3 w-16 ${SKELETON}`} />
      <span className={`h-6 w-20 ${SKELETON}`} />
      <span className={`h-3 w-24 ${SKELETON}`} />
    </div>
  );
}

/** Recently Changed's rows: a mark, a name and a line. */
export function RowsSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <ul aria-hidden className="m-0 flex list-none flex-col p-0">
      {Array.from({ length: rows }, (_, i) => (
        <li key={i} className="flex h-12 items-center gap-3 px-1.5">
          <span className={`size-8 shrink-0 !rounded-lg ${SKELETON}`} />
          <span className="flex min-w-0 flex-1 flex-col gap-1.5">
            <span className={`h-3.5 ${SKELETON}`} style={{ width: `${70 - ((i * 13) % 30)}%` }} />
            <span className={`h-2.5 w-2/5 ${SKELETON}`} />
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Most Used Images' tiles. */
export function TilesSkeleton() {
  return (
    <div aria-hidden className="grid grid-cols-3 gap-2">
      {Array.from({ length: 6 }, (_, i) => (
        <span key={i} className={`aspect-[4/3] !rounded-[10px] ${SKELETON}`} />
      ))}
    </div>
  );
}

/** Image Storage: a total, a bar and a legend. */
export function BarSkeleton() {
  return (
    <div aria-hidden className="flex flex-col gap-3">
      <span className={`h-6 w-32 ${SKELETON}`} />
      <span className={`h-2.5 w-full !rounded-full ${SKELETON}`} />
      <span className="flex gap-3">
        {[14, 18, 12].map((w) => (
          <span key={w} className={`h-3 ${SKELETON}`} style={{ width: `${w * 4}px` }} />
        ))}
      </span>
    </div>
  );
}

/** People's and Activity's rows: a face, a name and a line. */
export function FacesSkeleton({ rows = 5, tall = false }: { rows?: number; tall?: boolean }) {
  return (
    <ul aria-hidden className="m-0 flex list-none flex-col p-0">
      {Array.from({ length: rows }, (_, i) => (
        <li key={i} className={`flex items-center gap-2.5 px-1.5 ${tall ? 'h-12' : 'h-11'}`}>
          <span className={`size-[30px] shrink-0 !rounded-full ${SKELETON}`} />
          <span className="flex min-w-0 flex-1 flex-col gap-1.5">
            <span className={`h-3 ${SKELETON}`} style={{ width: `${55 - ((i * 11) % 25)}%` }} />
            <span className={`h-2.5 w-1/3 ${SKELETON}`} />
          </span>
        </li>
      ))}
    </ul>
  );
}

function CardSkeleton({ className = '', children }: { className?: string; children: ReactNode }) {
  return (
    <div aria-hidden className={`${DASH_CARD} ${className}`}>
      <div className="mb-3 flex min-h-7 items-center justify-between">
        <span className={`h-3.5 w-28 ${SKELETON}`} />
        <span className={`h-3 w-12 ${SKELETON}`} />
      </div>
      {children}
    </div>
  );
}

/** The whole Dashboard, while its code lands. */
export function SpaceDashSkeleton() {
  return (
    <div className="@container" aria-busy data-space-dash-loading="">
      <div className="flex flex-col gap-4">
        <div className={statsGrid(4)}>
          {Array.from({ length: 4 }, (_, i) => (
            <StatSkeleton key={i} />
          ))}
        </div>
        <div className={WIDGETS_GRID}>
          <div className={WIDGET_COLUMN}>
            <CardSkeleton>
              <RowsSkeleton />
            </CardSkeleton>
          </div>
          <div className={WIDGET_COLUMN}>
            <CardSkeleton>
              <TilesSkeleton />
            </CardSkeleton>
            <CardSkeleton className="hidden @2xl:flex">
              <BarSkeleton />
            </CardSkeleton>
          </div>
          <div className={WIDGET_COLUMN}>
            <CardSkeleton>
              <FacesSkeleton />
            </CardSkeleton>
          </div>
          <CardSkeleton className={WIDGET_FULL}>
            <FacesSkeleton rows={4} tall />
          </CardSkeleton>
        </div>
      </div>
    </div>
  );
}
