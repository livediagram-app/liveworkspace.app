// What a space's Dashboard draws while it loads (liveworkspace/docs/specs/004-index/one-explorer.md "A space's
// Dashboard"): each card in its own shape (rows, tiles, a bar, faces), never a spinner. Each widget draws its
// own part while its read is out.

import { SKELETON } from '../../ui/classes';
import { DASH_CARD, STAT_CELL } from './DashCard';

/** A stat card's placeholder: its label, a number and its line, each bar in its line's own height (16, 32 and 16 px,
 *  2 px apart, as StatsRow's card), so the card is the stat's size and the widgets under it never move when it lands. */
export function StatSkeleton() {
  return (
    <div aria-hidden className={`${DASH_CARD} !gap-0.5 !py-3.5 ${STAT_CELL}`}>
      <span className={`my-0.5 h-3 w-16 ${SKELETON}`} />
      <span className={`my-1 h-6 w-20 ${SKELETON}`} />
      <span className={`my-0.5 h-3 w-24 ${SKELETON}`} />
    </div>
  );
}

/** Recently Changed's rows: a mark, a name and a line. `ghost` keeps the room unseen, so a card's loaded, empty and
 *  failed states all stand in the one box (Work Tracker 1719). */
export function RowsSkeleton({ rows = 6, ghost = false }: { rows?: number; ghost?: boolean }) {
  return (
    <ul aria-hidden className={`m-0 flex list-none flex-col p-0 ${ghost ? 'invisible' : ''}`}>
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

/** Most Used Images' tiles: two rows of three, one on a phone, as the card draws its six at most. `ghost` keeps the
 *  room unseen, so the card's loaded, empty and failed states all stand in the one box (Work Tracker 1719). */
export function TilesSkeleton({ ghost = false }: { ghost?: boolean }) {
  return (
    <div
      aria-hidden
      className={`grid grid-cols-3 gap-2 @max-2xl:[&>span:nth-child(n+4)]:hidden ${ghost ? 'invisible' : ''}`}
    >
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
