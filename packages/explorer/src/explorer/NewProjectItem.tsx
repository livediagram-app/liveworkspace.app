'use client';

// New Project, the last item of every New and Create menu (liveworkspace/docs/specs/004-index/one-explorer.md "New
// Project in every New menu"), in every app's Explorer and liveworkspace's: a whole project, a file in each app, made
// and connected at once by liveworkspace's Start a Project. Not a tile like the rest: one full-width card under them,
// ringed in a kit's apps' colours over a faint wash of them. Its parts stack as the tiles' do (Work Tracker 1672): its
// apps' logos small in a row with a quiet arrow in the corner, then its name, then its line, which may wrap but never
// truncates.

import { lucideArrowRight } from '@liveworkspace/icons/lucide';
import { lucideGlyph } from '@liveworkspace/ui';
import { KitMarks, kitInks, kitsUrl } from '../kits';

const ArrowGlyph = lucideGlyph(lucideArrowRight, 14);

export const NEW_PROJECT_WORDS = {
  label: 'New Project',
  line: 'A file in every app, connected',
} as const;

export function NewProjectItem() {
  return (
    <div className="px-1.5 pt-1.5 pb-0.5">
      <a
        role="menuitem"
        tabIndex={-1}
        href={kitsUrl()}
        data-new-project=""
        style={kitInks}
        className="group relative flex flex-col gap-2 overflow-hidden rounded-lg border border-transparent px-3 py-2.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-slate-400/70 [background:linear-gradient(#fff,#fff)_padding-box,var(--kit-ring)_border-box] dark:[background:linear-gradient(#0f172a,#0f172a)_padding-box,var(--kit-ring-dark)_border-box]"
      >
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[image:var(--kit-wash)] opacity-70 transition-opacity duration-micro group-hover:opacity-100 group-focus-visible:opacity-100 dark:bg-[image:var(--kit-wash-dark)]"
        />
        <span className="relative flex items-center justify-between gap-2">
          <KitMarks size="sm" ring="bg-white ring-white dark:bg-slate-900 dark:ring-slate-900" />
          <span
            aria-hidden
            data-new-project-arrow=""
            className="flex shrink-0 text-slate-600 transition-transform duration-micro motion-safe:group-hover:translate-x-0.5 motion-safe:group-focus-visible:translate-x-0.5 dark:text-slate-300"
          >
            <ArrowGlyph />
          </span>
        </span>
        <span className="relative flex min-w-0 flex-col gap-0.5">
          <span className="text-[13px] leading-tight font-semibold text-slate-900 dark:text-white">
            {NEW_PROJECT_WORDS.label}
          </span>
          <span className="text-[11px] leading-snug text-slate-600 dark:text-slate-300">
            {NEW_PROJECT_WORDS.line}
          </span>
        </span>
      </a>
    </div>
  );
}
