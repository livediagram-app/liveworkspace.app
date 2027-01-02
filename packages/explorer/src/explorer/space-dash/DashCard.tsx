// A card of a space's Dashboard (liveworkspace/docs/specs/004-index/one-explorer.md "A space's Dashboard"): a white
// surface with a 1px border and 16px corners, labelled by its heading, with a quiet count beside the heading and, at
// its right, the tab it leads to. The layout's columns and the stats row live here too, so the skeleton that stands in
// while the Dashboard's code lands (DashSkeleton.tsx) has the same shape. Nothing heavy is imported: the skeleton loads
// with the Explorer.

import type { ReactNode } from 'react';
import { FOCUS_RING } from '../../ui/classes';
import { DashArt } from './dash-art';

export const DASH_CARD =
  'flex min-w-0 flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] @5xl:px-[18px] dark:border-slate-700 dark:bg-slate-800';

/** The stats: a row that scrolls sideways on a phone, two by two from 28rem of pane (a tablet beside the sidebar), one
 *  row from 64rem. */
export function statsGrid(cards: number): string {
  const wide =
    cards >= 4 ? '@5xl:grid-cols-4' : cards === 3 ? '@5xl:grid-cols-3' : '@5xl:grid-cols-2';
  const mid = cards >= 4 || cards === 2 ? '@md:grid-cols-2' : '@md:grid-cols-3';
  return `-mx-1 flex snap-x snap-mandatory gap-4 overflow-x-auto px-1 pb-1 [scrollbar-width:none] @md:grid @md:overflow-visible @md:pb-0 ${mid} ${wide}`;
}

/** One stat card's width in the sideways row, wide enough that the next card is cut by the edge (the design's phone),
 *  so the row reads as one to swipe; a grid cell from 28rem. */
export const STAT_CELL = 'w-[11.5rem] shrink-0 snap-start @md:w-auto';

/** The widgets: stacked on a phone; two columns from 42rem of pane; three from 64rem. Each column is `contents` while
 *  stacked, so its cards fall into the stack's order (Recently Changed, Most Used Images, People, Activity). */
export const WIDGETS_GRID =
  'flex flex-col gap-4 @2xl:grid @2xl:grid-cols-2 @2xl:items-start @5xl:grid-cols-3';
export const WIDGET_COLUMN = 'contents @2xl:flex @2xl:min-w-0 @2xl:flex-col @2xl:gap-4';
/** On a phone the stack runs Recently Changed, Trash, Shared by Link, then the rest in their columns' order (the
 *  design's phone); from two columns each sits in its own column. */
export const STACK_FIRST = '-order-3 @2xl:order-none';
export const STACK_SECOND = '-order-2 @2xl:order-none';
export const STACK_THIRD = '-order-1 @2xl:order-none';
/** A card the width of every column (a team's Activity). */
export const STACK_LAST = 'order-1 @2xl:order-none';

/** What a card says when the read it draws from failed: never its empty state, which would say there is nothing. The
 *  Try Again above the cards reads again. */
export function DashUnread({ children }: { children: ReactNode }) {
  return (
    <p className="m-0 px-1.5 py-3 text-[13px] leading-[18px] text-slate-500 dark:text-slate-400">
      {children}
    </p>
  );
}

export function DashCard({
  id,
  title,
  count,
  link,
  busy = false,
  className = '',
  children,
}: {
  id: string;
  title: string;
  /** A quiet count after the heading ("8", "in 38 files"). */
  count?: string | null;
  /** At the heading's right: the tab it leads to (CardLink). */
  link?: ReactNode;
  busy?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const headingId = `space-dash-${id}`;
  return (
    <section
      aria-labelledby={headingId}
      aria-busy={busy || undefined}
      data-space-dash-card={id}
      // `relative isolate overflow-hidden`: its light drawing sits behind everything in its top right corner. `pt-3`:
      // the heading row is the link's 28px, so its 20px heading lands 16px from the top, as from the side; 18px from a
      // wide pane's 64rem, as its sides (Work Tracker 1868).
      className={`${DASH_CARD} relative isolate overflow-hidden pt-3 @5xl:pt-3.5 ${className}`}
    >
      <DashArt id={id} />
      {/* Centred in the link's height: a card with no link keeps its heading on its neighbours' line. The row is 28px
          on every screen: a touch screen's bigger press area reaches past the link, never grows the row. */}
      <div className="mb-3 flex min-h-7 items-center gap-1.5">
        {/* The heading is the card's name alone; its count follows it, read after it. */}
        <h2
          id={headingId}
          // Its ring: keyboard focus lands here when the widget before it is taken away (focus-after.ts).
          className={`m-0 min-w-0 truncate rounded-sm text-[14px] font-semibold leading-5 text-slate-900 dark:text-slate-100 ${FOCUS_RING}`}
        >
          {title}
        </h2>
        {count ? (
          <span className="shrink-0 text-xs font-medium leading-5 tabular-nums text-slate-500 dark:text-slate-400">
            {count}
          </span>
        ) : null}

        {link ? <span className="ml-auto flex shrink-0">{link}</span> : null}
      </div>
      {children}
    </section>
  );
}
