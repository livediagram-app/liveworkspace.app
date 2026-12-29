'use client';

import { useEffect, useState } from 'react';

// The face a tab shows while its content is on its way (each product's docs/specs/006-*/per-tab-storage.md
// "Loading"): a skeleton shaped like what is coming, never a spinner on a blank page (knowledgebase "Empty States, New
// Surfaces and Shared Components", Loading). Each editor names its shape: a whiteboard's canvas of shapes, a planner's
// board of columns, a document's or design's page, a knowledgebase's page column. Everything here is decoration
// (`aria-hidden`); the overlay around it carries the status a screen reader hears.

export type TabSkeletonShape = 'canvas' | 'board' | 'page' | 'article';

/** How long a tab may take before its skeleton shows (ms): a quicker load shows nothing at all, so it never flashes. */
export const TAB_LOAD_SKELETON_DELAY_MS = 250;

/** True once `ms` have passed since the caller mounted. */
export function useShownAfter(ms: number): boolean {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setShown(true), ms);
    return () => clearTimeout(t);
  }, [ms]);
  return shown;
}

// One placeholder's fill, and the gentle breathing every placeholder shares (still under reduced motion).
const BLOCK = 'bg-slate-200 dark:bg-slate-800';
const BREATHE = 'motion-safe:animate-pulse';
// A card or page standing on the canvas: white with a hairline, as the real ones are.
const SHEET = 'bg-white shadow-sm ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800';
// The canvas's faint dot grid, so the skeleton reads as the canvas it stands in for.
const DOTS =
  'bg-[radial-gradient(circle,var(--color-slate-300)_1px,transparent_1.5px)] bg-[length:22px_22px] dark:bg-[radial-gradient(circle,var(--color-slate-800)_1px,transparent_1.5px)]';

export function TabLoadSkeleton({ shape }: { shape: TabSkeletonShape }) {
  const ground =
    shape === 'article' ? 'bg-white dark:bg-slate-950' : `bg-slate-50 dark:bg-slate-950 ${DOTS}`;
  return (
    <div
      aria-hidden="true"
      data-tab-load-skeleton={shape}
      className={`absolute inset-0 overflow-hidden ${ground} motion-safe:transition-opacity motion-safe:duration-300 motion-safe:starting:opacity-0`}
    >
      {shape === 'canvas' ? <CanvasFace /> : null}
      {shape === 'board' ? <BoardFace /> : null}
      {shape === 'page' ? <PageFace /> : null}
      {shape === 'article' ? <ArticleFace /> : null}
    </div>
  );
}

// A few shapes and the connectors between them, in the middle of the canvas, where a diagram's content lands.
function CanvasFace() {
  return (
    <div className="flex h-full items-center justify-center">
      <div className={`relative aspect-[8/5] w-[min(40rem,86%)] ${BREATHE}`}>
        <div className={`absolute left-[29%] top-[24%] h-0.5 w-[12%] ${BLOCK}`} />
        <div className={`absolute left-[61%] top-[28%] h-0.5 w-[12%] ${BLOCK}`} />
        <div className={`absolute left-[16%] top-[38%] h-[24%] w-0.5 ${BLOCK}`} />
        <div className={`absolute left-[73%] top-[42%] h-[18%] w-0.5 ${BLOCK}`} />
        <div className={`absolute left-[3%] top-[12%] h-[25%] w-[26%] rounded-xl ${BLOCK}`} />
        <div className={`absolute left-[41%] top-[4%] h-[36%] w-[20%] rounded-xl ${BLOCK}`} />
        <div className={`absolute left-[73%] top-[16%] h-[25%] w-[24%] rounded-xl ${BLOCK}`} />
        <div className={`absolute left-[6%] top-[62%] h-[28%] w-[32%] rounded-xl ${BLOCK}`} />
        <div
          className={`absolute left-[65%] top-[60%] aspect-square w-[16%] rounded-full ${BLOCK}`}
        />
      </div>
    </div>
  );
}

// Columns from the top left, each a heading and a few cards, as a board opens; a narrow screen clips the rest, as
// the board itself scrolls.
const BOARD_COLUMNS = [3, 2, 4, 1];
function BoardFace() {
  return (
    <div className={`flex h-full gap-4 px-5 pt-20 sm:gap-5 sm:px-10 sm:pt-24 ${BREATHE}`}>
      {BOARD_COLUMNS.map((cards, c) => (
        <div key={c} className="flex w-60 shrink-0 flex-col gap-3 sm:w-64">
          <div className={`mb-1 h-3.5 w-24 rounded-full ${BLOCK}`} />
          {Array.from({ length: cards }, (_, i) => (
            <div key={i} className={`flex flex-col gap-2 rounded-xl p-3.5 ${SHEET}`}>
              <div className={`h-2.5 rounded-full ${BLOCK} ${i % 2 ? 'w-3/5' : 'w-4/5'}`} />
              <div className={`h-2.5 w-2/5 rounded-full ${BLOCK}`} />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

// One page in the middle of the canvas: its heading, a few lines, a picture and the lines beside it.
function PageFace() {
  return (
    <div className="flex h-full items-center justify-center">
      <div
        className={`flex aspect-[4/3] w-[min(44rem,86%)] flex-col gap-[3%] rounded-xl p-[6%] ${SHEET} ${BREATHE}`}
      >
        <div className={`h-[7%] w-1/2 rounded-lg ${BLOCK}`} />
        <div className={`h-[3%] w-full rounded-full ${BLOCK}`} />
        <div className={`h-[3%] w-11/12 rounded-full ${BLOCK}`} />
        <div className="mt-[2%] flex flex-1 gap-[5%]">
          <div className={`w-[45%] rounded-lg ${BLOCK}`} />
          <div className="flex flex-1 flex-col gap-[9%] pt-[1%]">
            <div className={`h-[8%] w-full rounded-full ${BLOCK}`} />
            <div className={`h-[8%] w-4/5 rounded-full ${BLOCK}`} />
            <div className={`h-[8%] w-11/12 rounded-full ${BLOCK}`} />
            <div className={`h-[8%] w-3/5 rounded-full ${BLOCK}`} />
          </div>
        </div>
      </div>
    </div>
  );
}

// A page column from the top: its title, a line under it, then paragraphs of lines.
const ARTICLE_LINES = [
  ['w-full', 'w-11/12', 'w-4/5'],
  ['w-full', 'w-5/6', 'w-full', 'w-2/3'],
  ['w-11/12', 'w-3/5'],
];
function ArticleFace() {
  return (
    <div className={`mx-auto flex w-full max-w-3xl flex-col px-6 pt-14 sm:px-10 ${BREATHE}`}>
      <div className={`h-8 w-2/3 rounded-lg ${BLOCK}`} />
      <div className={`mt-4 h-3 w-1/4 rounded-full ${BLOCK}`} />
      {ARTICLE_LINES.map((lines, p) => (
        <div key={p} className="mt-8 flex flex-col gap-3">
          {lines.map((w, i) => (
            <div key={i} className={`h-3 rounded-full ${BLOCK} ${w}`} />
          ))}
        </div>
      ))}
    </div>
  );
}
