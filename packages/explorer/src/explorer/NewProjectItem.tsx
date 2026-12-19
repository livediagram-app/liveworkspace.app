'use client';

// New Project, the last item of every New and Create menu (liveworkspace/docs/specs/004-index/one-explorer.md "New
// Project in every New menu"), in every app's Explorer and liveworkspace's: a whole project, a file in each app, made
// and connected at once by liveworkspace's Start a Project. One row like the menu's others (Work Tracker 1678), under a
// hairline: a kit's four apps' logos in a 2 by 2 grid where the others have their app's tile, its name over its line,
// and a chevron at the end, ringed in those apps' colours over a faint wash of them.

import { lucideChevronRight } from '@liveworkspace/icons/lucide';
import { lucideGlyph } from '@liveworkspace/ui';
import { useId } from 'react';
import { KitGrid, kitInks, kitsUrl } from '../kits';

const ChevronGlyph = lucideGlyph(lucideChevronRight, 14);

export const NEW_PROJECT_WORDS = {
  label: 'New Project',
  line: 'Connected files across many apps',
} as const;

export function NewProjectItem() {
  const id = useId();
  return (
    <div className="p-0.5">
      <a
        role="menuitem"
        tabIndex={-1}
        href={kitsUrl()}
        data-new-project=""
        aria-labelledby={`${id}-name`}
        aria-describedby={`${id}-line`}
        style={kitInks}
        className="group relative flex overflow-hidden rounded-[10px] border border-transparent outline-none [background:linear-gradient(#fff,#fff)_padding-box,var(--kit-ring)_border-box] focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-1 focus-visible:ring-offset-white dark:[background:linear-gradient(#0f172a,#0f172a)_padding-box,var(--kit-ring-dark)_border-box] dark:focus-visible:ring-brand-400 dark:focus-visible:ring-offset-slate-900"
      >
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[image:var(--kit-wash)] opacity-80 transition-opacity duration-micro group-hover:opacity-100 group-focus-visible:opacity-100 group-active:opacity-100 dark:bg-[image:var(--kit-wash-dark)]"
        />
        <span className="relative flex w-full items-center gap-3 px-3 py-2.5 max-sm:py-3">
          <KitGrid />
          <span className="flex min-w-0 flex-1 flex-col gap-px">
            <span
              id={`${id}-name`}
              className="text-[13px] leading-tight font-semibold text-slate-900 dark:text-slate-50"
            >
              {NEW_PROJECT_WORDS.label}
            </span>
            <span
              id={`${id}-line`}
              className="text-[11.5px] leading-[1.35] text-slate-600 dark:text-slate-400"
            >
              {NEW_PROJECT_WORDS.line}
            </span>
          </span>
          <span
            aria-hidden
            data-new-project-arrow=""
            className="flex shrink-0 text-slate-600 transition-transform duration-micro motion-safe:group-hover:translate-x-0.5 motion-safe:group-focus-visible:translate-x-0.5 dark:text-slate-400"
          >
            <ChevronGlyph />
          </span>
        </span>
      </a>
    </div>
  );
}
