'use client';

// Publish Roadmap's preview (docs/specs/026-plan/public-roadmap.md "The dialog"): the public page as visitors will see
// it, in a browser frame beside the settings, scaled to fit its pane. Its columns and cards are the public page's own
// (RoadmapColumn, RoadmapCard) from useRoadmapPreview, so the two never differ. A picture only: inert, hidden from
// screen readers (the settings say everything it shows), scrolled sideways when the columns outgrow it. The heading
// takes the title as it is typed; the columns are memoised apart, so a keystroke never redraws the cards.
import { memo, useEffect, useRef, useState, type CSSProperties } from 'react';
import type { PublicRoadmapColumn } from '@liveplanner/api-schema';
import { lucideGlyph } from '@liveplanner/ui';
import { lucideLightbulb, lucideLock } from '@liveworkspace/icons/lucide';
import { formLookProps } from '@/components/forms/form-look';
import { RoadmapColumn, type CardHandlers } from './public/RoadmapColumn';
import type { RoadmapPreviewPage } from './use-roadmap-preview';

const LightbulbIcon = lucideGlyph(lucideLightbulb, 16);
const LockIcon = lucideGlyph(lucideLock, 11);

// The page at its own size: a column's width and the gap and padding around them (RoadmapPage).
const COLUMN_PX = 320;
const GAP_PX = 16;
const PAGE_PAD_PX = 48;
// The scale the page is drawn at: as large as fits, within a range that keeps it readable and never life-size.
const ZOOM_MIN = 0.36;
const ZOOM_MAX = 0.66;

export function previewZoom(paneWidth: number, columns: number): number {
  const n = Math.max(1, columns);
  const page = n * COLUMN_PX + (n - 1) * GAP_PX + PAGE_PAD_PX;
  if (paneWidth <= 0) return ZOOM_MAX;
  return Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, paneWidth / page));
}

const NO_PENDING: ReadonlySet<string> = new Set();
const nothing = () => {};
// The cards' handlers, one per Voting: the preview is a picture, so a vote or an open does nothing.
const HANDLERS: Readonly<Record<'on' | 'off', CardHandlers>> = {
  on: { voting: true, pending: NO_PENDING, onVote: nothing, onOpen: nothing },
  off: { voting: false, pending: NO_PENDING, onVote: nothing, onOpen: nothing },
};

const PreviewColumns = memo(function PreviewColumns({
  columns,
  voting,
}: {
  columns: readonly PublicRoadmapColumn[];
  voting: boolean;
}) {
  return (
    <div className="flex flex-row items-start gap-4 px-6">
      {columns.map((column, i) => (
        <div key={`${i}-${column.name}`} className="w-[320px] shrink-0">
          <RoadmapColumn
            column={column}
            filtering={false}
            handlers={HANDLERS[voting ? 'on' : 'off']}
          />
        </div>
      ))}
    </div>
  );
});

export function RoadmapPreview({
  page,
  title,
  intro,
  voting,
  suggest,
  url,
}: {
  page: RoadmapPreviewPage;
  title: string;
  // The Intro under the title, or blank.
  intro: string;
  voting: boolean;
  // Ideas on the page, or a suggestion form chosen (or to be made): the page offers Suggest an Idea.
  suggest: boolean;
  // The live link, once published; the frame's address bar shows it.
  url: string | null;
}) {
  const pane = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = pane.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(([entry]) => setWidth(entry?.contentRect.width ?? 0));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const zoom = previewZoom(width, page.columns.length);
  const look = page.look ? formLookProps(page.look) : null;
  const address = url ? url.replace(/^https?:\/\//, '') : 'Your roadmap’s link, once published';
  return (
    <div
      ref={pane}
      className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-slate-900/[0.08] dark:bg-slate-900 dark:ring-white/10"
      data-roadmap-preview=""
    >
      {/* The browser's bar: three dots and the page's address. */}
      <div className="flex h-8 shrink-0 items-center gap-3 border-b border-slate-200/80 bg-slate-100/80 px-3 dark:border-slate-700/80 dark:bg-slate-800/80">
        <span aria-hidden className="flex gap-1.5">
          <span className="size-2 rounded-full bg-rose-300 dark:bg-rose-400/60" />
          <span className="size-2 rounded-full bg-amber-300 dark:bg-amber-400/60" />
          <span className="size-2 rounded-full bg-emerald-300 dark:bg-emerald-400/60" />
        </span>
        <span className="flex h-5 min-w-0 flex-1 items-center gap-1.5 truncate rounded-md bg-white px-2 text-[11px] text-slate-500 dark:bg-slate-900 dark:text-slate-400">
          <LockIcon />
          <span className="truncate">{address}</span>
        </span>
      </div>
      <div
        {...look}
        style={
          look && page.look
            ? ({
                ...look.style,
                '--bd-light': page.look.backdrop.light,
                '--bd-dark': page.look.backdrop.dark,
              } as CSSProperties)
            : undefined
        }
        className={`scrollbar-slim min-h-0 flex-1 overflow-auto overscroll-contain ${
          look ? 'bg-[var(--bd-light)] dark:bg-[var(--bd-dark)]' : 'bg-slate-50 dark:bg-slate-950'
        }`}
      >
        <div inert aria-hidden style={{ zoom }} className="w-max pb-6 pt-6">
          <div className="flex items-end justify-between gap-8 px-6">
            <div className="min-w-0">
              <p className="text-[32px] font-semibold tracking-tight text-slate-900 [overflow-wrap:anywhere] dark:text-slate-50">
                {title}
              </p>
              {intro ? (
                <p className="mt-1 max-w-[40rem] text-[15px] text-slate-700 [overflow-wrap:anywhere] dark:text-slate-200">
                  {intro}
                </p>
              ) : null}
              {voting ? (
                <p className="mt-1 text-[15px] text-slate-600 dark:text-slate-300">
                  Vote for the ideas you want most.
                </p>
              ) : null}
            </div>
            {suggest ? (
              <span
                className={`inline-flex h-10 shrink-0 items-center gap-2 rounded-lg px-4 text-[14px] font-semibold shadow-sm ${
                  look
                    ? 'bg-[var(--form-accent)] text-[var(--form-on-accent)]'
                    : 'bg-brand-700 text-white'
                }`}
              >
                <LightbulbIcon />
                Suggest an Idea
              </span>
            ) : null}
          </div>
          <div className="mt-6">
            <PreviewColumns columns={page.columns} voting={voting} />
          </div>
        </div>
      </div>
    </div>
  );
}
