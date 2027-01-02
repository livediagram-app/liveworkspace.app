'use client';

// A list of categories down the side of a gallery, one chosen at a time: the gallery pickers' rail (Add an Action,
// Pick a Trigger, Add a Question and the Explorer's Add Widget: ui's TilePicker) and livedocuments's layout gallery
// (livedocuments/docs/specs/007-editor/pages-mode.md "The layout gallery"). A navigation landmark of buttons, the
// chosen one washed in the brand colour and `aria-current`; each may show its count. Up and Down move between them
// (Home and End to the ends) and Enter or Space chooses, as any button; Right hands the keyboard to what the rail
// stands beside (`onRight`). Disabled (a search is typed and the rail has nothing to choose) it dims and takes no
// press, and marks none chosen. A name too long for the rail wraps to a second line rather than being cut.

import type { KeyboardEvent, ReactNode } from 'react';

// `icon`: drawn before the name (the Automations templates' groups).
export type RailCategory = { id: string; label: string; count?: number; icon?: ReactNode };

const ON = 'bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-200';
const OFF =
  'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-50';

export function CategoryRail({
  categories,
  value,
  onChoose,
  ariaLabel,
  disabled = false,
  onRight,
  className = '',
}: {
  categories: readonly RailCategory[];
  value: string;
  onChoose: (id: string) => void;
  ariaLabel: string;
  disabled?: boolean;
  // The Right arrow on a category: the keyboard moves into what the rail sits beside (its tiles).
  onRight?: () => void;
  className?: string;
}) {
  const onKey = (e: KeyboardEvent<HTMLElement>) => {
    const buttons = Array.from(
      e.currentTarget.querySelectorAll<HTMLButtonElement>('[data-rail-category]'),
    );
    const at = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (at < 0) return;
    if (e.key === 'ArrowRight' && onRight) {
      e.preventDefault();
      onRight();
      return;
    }
    const next =
      e.key === 'ArrowDown'
        ? Math.min(buttons.length - 1, at + 1)
        : e.key === 'ArrowUp'
          ? Math.max(0, at - 1)
          : e.key === 'Home'
            ? 0
            : e.key === 'End'
              ? buttons.length - 1
              : null;
    if (next === null) return;
    e.preventDefault();
    buttons[next]?.focus();
  };
  return (
    <nav aria-label={ariaLabel} onKeyDown={onKey} className={`flex flex-col gap-0.5 ${className}`}>
      {categories.map((c) => {
        const on = !disabled && c.id === value;
        return (
          <button
            key={c.id}
            type="button"
            data-rail-category={c.id}
            aria-current={on ? 'true' : undefined}
            disabled={disabled}
            onClick={() => onChoose(c.id)}
            className={`flex shrink-0 cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-[13px] font-medium transition focus-visible:outline-2 focus-visible:outline-brand-600 dark:focus-visible:outline-brand-400 disabled:cursor-default disabled:opacity-50 ${on ? ON : OFF}`}
          >
            {c.icon ? (
              <span aria-hidden className="shrink-0">
                {c.icon}
              </span>
            ) : null}
            <span className={`min-w-0 line-clamp-2 break-words ${c.icon ? 'flex-1' : ''}`}>
              {c.label}
            </span>
            {c.count === undefined ? null : (
              <span
                className={`shrink-0 text-[11px] font-normal tabular-nums ${on ? 'text-brand-700 dark:text-brand-200' : 'text-slate-500 dark:text-slate-400'}`}
              >
                {c.count}
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );
}
