'use client';

// The run strip (Direction 3, 3D): "This run · 3 added" and a thumbnail of each card added since the dialog opened,
// newest last. A thumbnail opens its card's panel and ends the run.
import type { RunCard } from './useCardPhotoRun';

export function PhotoRunStrip({
  run,
  phone,
  onOpen,
}: {
  run: readonly RunCard[];
  phone: boolean;
  onOpen: (id: string) => void;
}) {
  if (run.length === 0) return null;
  return (
    <div
      data-card-photo-run=""
      className={`flex items-center gap-2 ${
        phone
          ? 'flex-wrap'
          : 'border-t border-slate-100 bg-slate-50 px-5 py-2.5 dark:border-slate-800 dark:bg-slate-800/60'
      }`}
    >
      <span className="text-[12px] font-semibold text-slate-600 dark:text-slate-300">
        {phone ? `This run · ${run.length}` : `This run · ${run.length} added`}
      </span>
      <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
        {run.map((c) => (
          <li key={c.id}>
            <button
              type="button"
              aria-label={`Open “${c.title}”`}
              className={`relative block overflow-hidden border border-slate-200 bg-slate-200 transition hover:ring-2 hover:ring-brand-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 dark:border-slate-700 dark:bg-slate-700 ${
                phone
                  ? 'h-10 w-[52px] rounded-[7px] pointer-coarse:min-h-11'
                  : 'h-[34px] w-11 rounded-md'
              }`}
              onClick={() => onOpen(c.id)}
            >
              {c.thumb ? <img src={c.thumb} alt="" className="size-full object-cover" /> : null}
            </button>
          </li>
        ))}
      </ul>
      {phone ? null : (
        <span className="ml-auto text-[12px] text-slate-500 dark:text-slate-400">
          Each opens its card
        </span>
      )}
    </div>
  );
}
