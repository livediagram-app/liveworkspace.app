'use client';

// A key to Catch Up's chart (docs/specs/026-plan/catch-up.md "The keys"): an icon, a bold count and a label for each
// kind that has something. Pressing one lists that kind's cards across every day; pressing it again goes back.
import type { CatchUp, CatchUpGroupId } from '@liveplanner/items';
import { KIND_ICON, KIND_TEXT } from './catch-up-kinds';

const LABELS: Readonly<Record<CatchUpGroupId, string>> = {
  finished: 'Finished',
  new: 'New',
  other: 'Other',
  back: 'Moved Back',
  overdue: 'Now Overdue',
  discussed: 'Comments',
};

export function CatchUpKey({
  label,
  kinds,
  catchUp,
  picked,
  onPick,
}: {
  label: string;
  kinds: readonly CatchUpGroupId[];
  catchUp: CatchUp;
  picked: CatchUpGroupId | null;
  onPick: (kind: CatchUpGroupId) => void;
}) {
  const shown = kinds
    .map((kind) => ({
      kind,
      // Comments are counted as comments, everything else as cards.
      count:
        kind === 'discussed'
          ? catchUp.counts.comments
          : (catchUp.groups.find((g) => g.id === kind)?.rows.length ?? 0),
    }))
    .filter((k) => k.count > 0);
  if (shown.length === 0) return null;
  return (
    <div role="group" aria-label={label} className="-mx-1.5 flex flex-wrap items-center gap-0.5">
      {shown.map(({ kind, count }) => {
        const Icon = KIND_ICON[kind];
        const on = picked === kind;
        return (
          <button
            key={kind}
            type="button"
            aria-pressed={on}
            onClick={() => onPick(kind)}
            data-catch-up-key={kind}
            className={`flex h-7 cursor-pointer items-center gap-1.5 rounded-lg px-1.5 text-[12px] transition-colors duration-micro focus-visible:outline-2 focus-visible:outline-brand-600 motion-reduce:transition-none dark:focus-visible:outline-brand-300 pointer-coarse:h-11 ${
              on
                ? 'bg-brand-100 text-brand-800 dark:bg-brand-500/25 dark:text-brand-100'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-800 active:bg-slate-200 dark:text-slate-300 dark:hover:bg-white/[0.06] dark:hover:text-slate-100 dark:active:bg-white/[0.1]'
            }`}
          >
            <span aria-hidden className={`flex shrink-0 ${on ? '' : KIND_TEXT[kind]}`}>
              <Icon size={14} />
            </span>
            <span className="whitespace-nowrap">
              <b
                className={`text-[13px] font-bold tabular-nums ${on ? '' : 'text-slate-900 dark:text-slate-100'}`}
              >
                {count}
              </b>{' '}
              {LABELS[kind]}
            </span>
          </button>
        );
      })}
    </div>
  );
}
