'use client';

// The set-up's stages (docs/specs/026-plan/session-tabs.md "Making one"): a checklist of the statuses the picked types
// use, in two columns (one on a phone), each row its tick box, its name and how many cards it holds now; in Session
// Settings a dot on a row whose tick changed. With nothing ticked it is outlined in the error colour.
export function StageChecklist({
  label,
  stages,
  nameOf,
  counts,
  ticked,
  changed,
  invalid,
  onToggle,
}: {
  // The group's name: the kind's stages heading (Stages, Intake Stages, Done Stages, In-flight Stages).
  label: string;
  stages: readonly string[];
  nameOf: (stage: string) => string;
  counts: ReadonlyMap<string, number>;
  ticked: (stage: string) => boolean;
  changed: (stage: string) => boolean;
  invalid: boolean;
  onToggle: (stage: string) => void;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      data-session-stages=""
      className={`grid grid-cols-1 overflow-hidden rounded-[10px] border sm:grid-cols-2 ${
        invalid ? 'border-red-600 dark:border-red-400' : 'border-slate-200 dark:border-slate-700'
      }`}
    >
      {stages.map((s, i) => {
        const on = ticked(s);
        const count = counts.get(s) ?? 0;
        return (
          <label
            key={s}
            data-session-stage={s}
            className={`flex min-h-9 cursor-pointer items-center gap-2.5 px-3 py-1.5 text-[13px] text-slate-800 transition-colors hover:bg-slate-50 pointer-coarse:min-h-11 dark:text-slate-100 dark:hover:bg-slate-800/60 ${
              i > 0 ? 'border-t border-slate-200 dark:border-slate-700' : ''
            } ${i === 1 ? 'sm:border-t-0' : ''} ${
              i % 2 ? 'sm:border-l sm:border-slate-200 sm:dark:border-slate-700' : ''
            }`}
          >
            <input
              type="checkbox"
              checked={on}
              onChange={() => onToggle(s)}
              className="size-4 shrink-0 cursor-pointer accent-brand-700 dark:accent-brand-400"
            />
            <span className="min-w-0 truncate">{nameOf(s)}</span>
            {changed(s) ? (
              <span
                className="size-1.5 shrink-0 rounded-full bg-brand-600 dark:bg-brand-300"
                data-stage-changed=""
              >
                <span className="sr-only">, changed</span>
              </span>
            ) : null}
            <span
              className={`ml-auto pl-2 text-[12px] tabular-nums ${
                count ? 'text-slate-600 dark:text-slate-300' : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {count}
              <span className="sr-only"> {count === 1 ? 'card' : 'cards'}</span>
            </span>
          </label>
        );
      })}
    </div>
  );
}
