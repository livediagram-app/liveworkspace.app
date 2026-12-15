'use client';

// A card's progress (docs/specs/026-plan/plan-board.md "The card layouts"): its checklist and its subtasks (the cards
// whose Parent is this one), as two cards with bars (Command Center, Card Story) or two rings (Bento Hero). Each
// opens where it is edited: the checklist's tab, or the subtask itself. Nothing when the card has neither.
import { itemStatus, itemTitle, type Item } from '@liveplanner/items';
import { CheckIcon } from '@liveplanner/ui';
import { percentOf, type ChecklistRow, type Subtasks } from './card-layout-data';

export type Progress = {
  checklist: { done: number; total: number } | null;
  // Its steps, listed on the summary card and ticked there with `onTick` (absent for someone who can't edit).
  checklistRows?: readonly ChecklistRow[];
  onTick?: ((index: number) => void) | undefined;
  // Whether the tab showing holds the Checklist field itself: a summary right above it would list it twice.
  checklistShown?: boolean;
  subtasks: Subtasks | null;
  // Shows the checklist where it is edited (its tab), absent when it has none.
  onChecklist?: (() => void) | undefined;
  onOpen: (itemId: string) => void;
  statusNames: ReadonlyMap<string, string>;
  doneOf: (item: Item) => boolean;
};

const CARD =
  'flex min-w-0 flex-col gap-2 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-900';
const SUBTASKS_SHOWN = 3;
// The steps the Checklist summary lists before "and N more".
export const CHECKLIST_SHOWN = 4;

function Bar({ done, total, label }: { done: number; total: number; label: string }) {
  const pct = percentOf(done, total);
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={done}
      aria-valuetext={`${done} of ${total}`}
      className="h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"
    >
      <div
        className={`h-full rounded-full transition-[width] duration-200 motion-reduce:transition-none ${pct === 100 ? 'bg-emerald-500' : 'bg-brand-500'}`}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

/** Two cards side by side: Subtasks and Checklist, each with its first few. `aboveTabs`: drawn straight above the
 *  type's tabs, where a tab holding the Checklist field already lists every step, so its card is left out then. */
export function ProgressCards({
  progress,
  aboveTabs = false,
}: {
  progress: Progress;
  aboveTabs?: boolean;
}) {
  const { subtasks } = progress;
  const checklist = aboveTabs && progress.checklistShown ? null : progress.checklist;
  if (!checklist && !subtasks) return null;
  const rows = progress.checklistRows ?? [];
  return (
    <div
      data-card-progress=""
      className={`mb-5 grid grid-cols-1 gap-3 ${checklist && subtasks ? 'sm:grid-cols-2' : ''}`}
    >
      {subtasks ? (
        <section aria-label="Subtasks" className={CARD}>
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="text-[12px] font-semibold text-slate-700 dark:text-slate-200">
              Subtasks
            </h3>
            <span className="text-[12px] tabular-nums text-slate-500 dark:text-slate-400">
              {subtasks.done}/{subtasks.cards.length}
            </span>
          </div>
          <Bar done={subtasks.done} total={subtasks.cards.length} label="Subtasks done" />
          <ul className="flex flex-col">
            {subtasks.cards.slice(0, SUBTASKS_SHOWN).map((c) => {
              const done = progress.doneOf(c);
              return (
                <li key={c.id}>
                  <button
                    type="button"
                    onClick={() => progress.onOpen(c.id)}
                    className="-mx-1.5 flex w-[calc(100%+0.75rem)] min-w-0 cursor-pointer items-center gap-2 rounded-md px-1.5 py-1 text-left text-[13px] transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 pointer-coarse:py-2 dark:hover:bg-slate-800"
                  >
                    <span
                      aria-hidden
                      className={`flex size-4 shrink-0 items-center justify-center rounded-full ${done ? 'bg-emerald-500 text-white' : 'border border-slate-300 dark:border-slate-600'}`}
                    >
                      {done ? <CheckIcon size={10} /> : null}
                    </span>
                    <span
                      className={`min-w-0 flex-1 truncate ${done ? 'text-slate-500 line-through dark:text-slate-400' : 'text-slate-800 dark:text-slate-100'}`}
                    >
                      {itemTitle(c) || 'Untitled'}
                    </span>
                    <span className="shrink-0 text-[11px] text-slate-500 dark:text-slate-400">
                      {progress.statusNames.get(itemStatus(c) ?? '') ?? ''}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          {subtasks.cards.length > SUBTASKS_SHOWN ? (
            <p className="text-[12px] text-slate-500 dark:text-slate-400">
              and {subtasks.cards.length - SUBTASKS_SHOWN} more under Linked Cards
            </p>
          ) : null}
        </section>
      ) : null}
      {checklist ? (
        <section aria-label="Checklist" className={CARD}>
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="text-[12px] font-semibold text-slate-700 dark:text-slate-200">
              Checklist
            </h3>
            <span className="text-[12px] tabular-nums text-slate-500 dark:text-slate-400">
              {checklist.done}/{checklist.total}
            </span>
          </div>
          <Bar done={checklist.done} total={checklist.total} label="Checklist done" />
          <ul className="flex flex-col">
            {rows.slice(0, CHECKLIST_SHOWN).map((r, i) => (
              <li key={i} className="flex min-w-0 items-center gap-2 py-1 pointer-coarse:py-1.5">
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={r.done}
                  aria-label={r.text}
                  disabled={!progress.onTick}
                  onClick={() => progress.onTick?.(i)}
                  className={`relative flex size-4 shrink-0 items-center justify-center rounded-[4px] border-2 transition touch-target focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 enabled:cursor-pointer ${
                    r.done
                      ? 'border-brand-700 bg-brand-700 text-white dark:border-brand-600 dark:bg-brand-600'
                      : 'border-slate-300 enabled:hover:border-brand-500 dark:border-slate-600'
                  }`}
                >
                  {r.done ? <CheckIcon size={10} /> : null}
                </button>
                <span
                  className={`min-w-0 flex-1 truncate text-[13px] ${r.done ? 'text-slate-500 line-through dark:text-slate-400' : 'text-slate-800 dark:text-slate-100'}`}
                >
                  {r.text}
                </span>
              </li>
            ))}
          </ul>
          {rows.length > CHECKLIST_SHOWN ? (
            <p className="text-[12px] text-slate-500 dark:text-slate-400">
              and {rows.length - CHECKLIST_SHOWN} more
            </p>
          ) : null}
          {progress.onChecklist ? (
            <button
              type="button"
              onClick={progress.onChecklist}
              className="-mx-1.5 mt-auto w-fit cursor-pointer rounded-md px-1.5 py-1 text-[12px] font-medium text-brand-700 transition hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 pointer-coarse:py-2 dark:text-brand-300 dark:hover:bg-brand-500/10"
            >
              Open Checklist
            </button>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}

function Ring({
  done,
  total,
  label,
  colour,
}: {
  done: number;
  total: number;
  label: string;
  colour: string;
}) {
  const pct = percentOf(done, total);
  return (
    <div className="flex min-w-0 flex-col items-center gap-1.5">
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={done}
        aria-valuetext={`${done} of ${total}`}
        className="relative size-[74px] rounded-full"
        style={{
          background: `conic-gradient(${pct === 100 ? '#10b981' : colour} ${pct * 3.6}deg, var(--ring-rest) 0)`,
        }}
      >
        <span className="absolute inset-[7px] flex flex-col items-center justify-center rounded-full bg-white dark:bg-slate-900">
          <span className="text-[15px] font-semibold tabular-nums text-slate-900 dark:text-slate-50">
            {done}/{total}
          </span>
        </span>
      </div>
      <span className="text-[12px] text-slate-600 dark:text-slate-300">{label}</span>
    </div>
  );
}

/** Two rings: the checklist and the subtasks, and the next thing to do under them. */
export function ProgressRings({ progress, colour }: { progress: Progress; colour: string }) {
  const { checklist, subtasks } = progress;
  if (!checklist && !subtasks) return null;
  const next = subtasks?.cards.find((c) => !progress.doneOf(c));
  return (
    <div
      data-card-progress="rings"
      className="flex flex-col gap-3 [--ring-rest:#e2e8f0] dark:[--ring-rest:#334155]"
    >
      <div className="flex flex-wrap items-start justify-around gap-4">
        {checklist ? (
          <Ring done={checklist.done} total={checklist.total} label="Checklist" colour={colour} />
        ) : null}
        {subtasks ? (
          <Ring
            done={subtasks.done}
            total={subtasks.cards.length}
            label="Subtasks"
            colour={colour}
          />
        ) : null}
      </div>
      {next ? (
        <button
          type="button"
          onClick={() => progress.onOpen(next.id)}
          className="min-w-0 cursor-pointer truncate rounded-md px-1.5 py-1 text-left text-[12px] text-slate-600 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <span className="font-medium text-slate-800 dark:text-slate-100">Next:</span>{' '}
          {itemTitle(next) || 'Untitled'}
        </button>
      ) : progress.onChecklist ? (
        <button
          type="button"
          onClick={progress.onChecklist}
          className="w-fit cursor-pointer rounded-md px-1.5 py-1 text-[12px] font-medium text-brand-700 transition hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 dark:text-brand-300 dark:hover:bg-brand-500/10"
        >
          Open Checklist
        </button>
      ) : null}
    </div>
  );
}
