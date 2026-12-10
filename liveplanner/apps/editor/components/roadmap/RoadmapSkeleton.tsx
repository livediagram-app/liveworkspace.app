// Publish Roadmap loading, in its own shape (owner, 2026-11-17: nothing shrinks or grows as the settings arrive): the
// status strip, the Page and What Shows sections, and beside them on a desktop the preview's frame and columns.
const BAR = 'animate-pulse rounded bg-slate-200/80 motion-reduce:animate-none dark:bg-slate-700/60';
const BOX = 'animate-pulse rounded-lg bg-slate-100 motion-reduce:animate-none dark:bg-slate-800/70';

export function RoadmapSettingsSkeleton() {
  return (
    <div aria-busy="true" data-roadmap-skeleton="" className="flex flex-col gap-7">
      <span className="sr-only">Loading your roadmap</span>
      <div className="flex flex-col gap-3">
        <div className={`h-3 w-12 ${BAR}`} />
        <div className={`h-10 ${BOX}`} />
        <div className={`h-10 ${BOX}`} />
      </div>
      <div className="flex flex-col gap-3">
        <div className={`h-3 w-20 ${BAR}`} />
        {[0, 1, 2].map((n) => (
          <div key={n} className={`h-12 ${BOX}`} />
        ))}
      </div>
      <div className="flex flex-col gap-3">
        <div className={`h-3 w-16 ${BAR}`} />
        <div className={`h-12 ${BOX}`} />
      </div>
    </div>
  );
}

export function RoadmapPreviewSkeleton() {
  return (
    <div
      aria-hidden
      className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl bg-white ring-1 ring-slate-900/[0.08] dark:bg-slate-900 dark:ring-white/10"
    >
      <div className="h-8 shrink-0 border-b border-slate-200/80 bg-slate-100/80 dark:border-slate-700/80 dark:bg-slate-800/80" />
      <div className="flex flex-1 flex-col gap-4 p-5">
        <div className={`h-5 w-40 ${BAR}`} />
        <div className="flex gap-3">
          {[0, 1, 2].map((n) => (
            <div key={n} className={`h-48 flex-1 ${BOX}`} />
          ))}
        </div>
      </div>
    </div>
  );
}
