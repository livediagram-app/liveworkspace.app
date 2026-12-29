'use client';
// A Fine Tune row in Style (docs/specs/030-site/theme-studio.md "Fine Tune"), as livedocuments' Style rows are: a small
// picture of the part as it is now, its name and a line on its value, and a chevron; a press opens the part.
import type { ReactNode } from 'react';
import { lucideChevronRight } from '@liveworkspace/icons/lucide';
import { lucideGlyph } from '@livesites/ui';

const Chevron = lucideGlyph(lucideChevronRight, 16);

export function FineTuneRow({
  art,
  title,
  line,
  onOpen,
}: {
  art: ReactNode;
  title: string;
  line: string;
  onOpen: () => void;
}) {
  return (
    <button
      type="button"
      data-fine-tune={title}
      onClick={onOpen}
      className="group/row flex min-h-14 w-full cursor-pointer items-center gap-3 rounded-lg px-2 py-2 text-left outline-none transition-colors duration-micro hover:bg-slate-100 focus-visible:ring-2 focus-visible:ring-brand-500 active:bg-slate-200/70 motion-reduce:transition-none dark:hover:bg-slate-800 dark:active:bg-slate-700"
    >
      <span
        aria-hidden
        className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-md border border-slate-200 dark:border-slate-700"
      >
        {art}
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-[13px] font-semibold text-slate-900 dark:text-slate-100">
          {title}
        </span>
        <span className="truncate text-xs text-slate-500 dark:text-slate-400">{line}</span>
      </span>
      <span
        aria-hidden
        className="text-slate-400 transition-transform duration-micro group-hover/row:translate-x-0.5 motion-reduce:transition-none dark:text-slate-400"
      >
        <Chevron />
      </span>
    </button>
  );
}
