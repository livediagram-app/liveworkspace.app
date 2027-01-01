// The action page's card (liveworkspace/docs/specs/004-index/one-explorer.md "How the action page looks"): the app's
// logo and the Offline pill, the stage the drawing sits on, and the item it acts on as a chip with the app's mark.
// One frame for every state, so the page never jumps as it moves from asking to working to done.

import type { ReactNode } from 'react';
import { Brand, BrandGlyph, BrandMark, type BrandApp } from '@liveworkspace/brand';
import { OFFLINE_ART_CSS } from './OfflineActionArt';

// The questions' buttons: stacked on a phone, the main one on top and in thumb reach; side by side from `sm`.
export const ACTIONS =
  'mt-6 flex w-full flex-col-reverse gap-2 sm:w-auto sm:flex-row sm:justify-center';
export const ACTION_BUTTON = 'w-full sm:w-auto';

export function OfflineActionCard({
  app,
  stage,
  compact = false,
  children,
}: {
  app: BrandApp;
  // The drawing; the app's prism, floating, while there is nothing to draw yet.
  stage: ReactNode | null;
  // A shorter stage, for the folder pick, whose list needs the room.
  compact?: boolean;
  children: ReactNode;
}) {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-slate-50 p-4 sm:p-6 dark:bg-slate-950">
      <style>{OFFLINE_ART_CSS}</style>
      <div
        data-offline-card=""
        className="w-full max-w-[26rem] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl shadow-slate-900/[0.06] dark:border-slate-800 dark:bg-slate-900 dark:shadow-black/40"
      >
        <div className="flex items-center justify-between gap-3 px-5 pt-4">
          <Brand app={app} size="sm" />
          <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
            <BrowserGlyph />
            <span className="text-optical-line">Offline</span>
          </span>
        </div>
        <div
          data-offline-stage=""
          className={`mx-5 mt-4 flex items-center justify-center rounded-xl bg-brand-50 ring-1 ring-brand-100 ring-inset dark:bg-brand-950/40 dark:ring-brand-900/60 ${
            compact ? 'h-28' : 'h-36'
          }`}
        >
          {stage ?? <BrandMark app={app} variant="full" className="animate-empty-float size-14" />}
        </div>
        <div className="flex flex-col items-center px-6 pt-5 pb-6 text-center">{children}</div>
      </div>
    </main>
  );
}

/** The item the page acts on: its name, cut short on one line, beside the app's mark. */
export function ItemChip({ title }: { title: string }) {
  return (
    <span
      data-offline-item=""
      className="mb-3 inline-flex max-w-full items-center gap-1.5 rounded-full border border-slate-200 bg-white py-1 pr-3 pl-2 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
    >
      <BrandGlyph className="size-3.5 shrink-0 text-brand-700 dark:text-brand-400" />
      <span className="text-optical-line truncate">{title}</span>
    </span>
  );
}

/** The thin running bar under a working line; still under reduced motion. */
export function WorkingBar() {
  return (
    <span
      aria-hidden
      className="mt-5 block h-1 w-32 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"
    >
      <span className="ofa-bar block h-full w-2/5 rounded-full bg-brand-500 dark:bg-brand-400" />
    </span>
  );
}

function BrowserGlyph() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      className="size-3.5"
    >
      <rect x="1.75" y="2.75" width="12.5" height="10.5" rx="2" />
      <path d="M1.75 6h12.5" />
    </svg>
  );
}
