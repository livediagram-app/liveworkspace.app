// One of Publish Roadmap's labelled sections (docs/specs/026-plan/public-roadmap.md "The dialog"): Board, Page, What
// Shows and Visitors, each a small heading over its controls and a line saying what it decides.
import { useId, type ReactNode } from 'react';

export function RoadmapSection({
  title,
  hint,
  data,
  children,
}: {
  title: string;
  // What the section decides about the page, in a line under its heading.
  hint?: string;
  data?: string;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3" data-roadmap-section={data}>
      <header className="flex flex-col gap-0.5">
        <h3
          id={id}
          className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400"
        >
          {title}
        </h3>
        {hint ? <p className="text-xs text-slate-500 dark:text-slate-400">{hint}</p> : null}
      </header>
      {children}
    </section>
  );
}
