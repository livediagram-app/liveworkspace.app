'use client';

// A row's square icon button, as Offline's and Archived's lists in the Explorer draw it (explorer/ThisBrowser.tsx,
// explorer/ArchivedThisBrowser.tsx): what is left of the editor panel's pane parts since the panel became a mini
// dashboard (Work Tracker 1858).
import type { ReactNode } from 'react';
import { Tooltip } from '@liveworkspace/ui';

// A square icon button for a row's own verbs (Restore, Delete), named by its tooltip.
export function PaneIconButton({
  label,
  onClick,
  tone = 'brand',
  children,
}: {
  label: string;
  onClick: (e: React.MouseEvent<HTMLButtonElement>) => void;
  tone?: 'brand' | 'danger';
  children: ReactNode;
}) {
  return (
    <Tooltip label={label}>
      <button
        type="button"
        aria-label={label}
        onClick={onClick}
        className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg bg-white text-slate-500 ring-1 ring-slate-200 shadow-sm transition focus-visible:outline-2 focus-visible:outline-brand-500 pointer-coarse:h-11 pointer-coarse:w-11 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700 [&_svg]:h-4 [&_svg]:w-4 ${
          tone === 'danger'
            ? 'hover:bg-rose-50 hover:text-rose-600 hover:ring-rose-200 dark:hover:bg-rose-500/15 dark:hover:text-rose-300 dark:hover:ring-rose-400/40'
            : 'hover:bg-brand-50 hover:text-brand-700 hover:ring-brand-200 dark:hover:bg-brand-500/15 dark:hover:text-brand-200 dark:hover:ring-brand-400/40'
        }`}
      >
        {children}
      </button>
    </Tooltip>
  );
}
