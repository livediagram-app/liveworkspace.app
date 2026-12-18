import type { ReactNode } from 'react';

// A labelled group of a sided gallery's search results (the Icons and Shapes categories): one per side, in the
// switch's order, headed as the category flyout's own groups are.
export function ResultGroup({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: ReactNode;
}) {
  return (
    // Marked for the rail's jump links (PaletteCategoryRail `matchGroups`).
    <section aria-label={title} data-result-group={id} className="flex flex-col gap-1.5">
      <h4 className="flex items-center gap-2 px-1 pt-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
        {title}
        <span aria-hidden className="h-px flex-1 bg-slate-100 dark:bg-slate-800" />
      </h4>
      {children}
    </section>
  );
}
