'use client';

// Step 1, Choose a Theme (docs/specs/030-knowledgebase/welcome-wizard.md): every theme Knowledgebase Style's Colours
// lists, each a calm selection box: its colour chip (lib/knowledge-style/theme-swatch.ts), its name and a radio. No
// picture of a page. Four to a row on a desktop, so all of them show at once. Native radios in one group: the arrow
// keys move and choose, one click picks.
import { useId } from 'react';
import { LISTED_THEMES } from '@/lib/knowledge-style/knowledge-looks';
import { themeName } from '@/lib/knowledge-style/knowledge-style-words';
import { THEME_SWATCH_BACKGROUND } from '@/lib/knowledge-style/theme-swatch';

const BOX =
  'relative flex h-12 cursor-pointer items-center gap-2 rounded-[10px] border px-2.5 transition-[border-color,background-color,box-shadow] duration-short motion-reduce:transition-none has-[:disabled]:cursor-not-allowed has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand-600 dark:has-[:focus-visible]:outline-brand-300';
const BOX_ON =
  'border-brand-600 bg-brand-50 shadow-[0_0_0_3px] shadow-brand-600/18 dark:border-brand-400 dark:bg-brand-400/12 dark:shadow-brand-400/28';
const BOX_OFF =
  'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:hover:border-slate-500 dark:hover:bg-slate-800';

export function ThemeStep({
  theme,
  labelledBy,
  disabled,
  onPick,
}: {
  theme: string;
  labelledBy: string;
  disabled: boolean;
  onPick: (theme: string) => void;
}) {
  const name = useId();
  return (
    <div
      role="radiogroup"
      aria-labelledby={labelledBy}
      className="grid grid-cols-2 gap-2 sm:grid-cols-4"
      data-welcome-themes=""
    >
      {LISTED_THEMES.map((id) => {
        const on = id === theme;
        return (
          <label key={id} className={`${BOX} ${on ? BOX_ON : BOX_OFF}`} data-welcome-theme={id}>
            <input
              type="radio"
              name={name}
              value={id}
              checked={on}
              disabled={disabled}
              onChange={() => onPick(id)}
              className="sr-only"
            />
            {/* The theme by its colours: its tint and accent split, or its hues in a wheel. */}
            <span
              aria-hidden
              className="size-6 shrink-0 rounded-[7px] shadow-[inset_0_0_0_1px] shadow-slate-900/12 dark:shadow-white/16"
              style={{ background: THEME_SWATCH_BACKGROUND.get(id) }}
              data-welcome-swatch=""
            />
            <span className="min-w-0 flex-1 truncate text-[13px] font-semibold text-slate-800 dark:text-slate-100">
              {themeName(id)}
            </span>
            <span
              aria-hidden
              className={`flex size-[18px] shrink-0 items-center justify-center rounded-full border-2 transition-colors duration-short motion-reduce:transition-none ${
                on
                  ? 'border-brand-700 bg-brand-700 text-white dark:border-brand-400 dark:bg-brand-400 dark:text-slate-900'
                  : 'border-slate-500'
              }`}
            >
              {on ? (
                <svg
                  viewBox="0 0 16 16"
                  className="size-2.5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.8"
                >
                  <path d="M3.5 8.5l3 3 6-7" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              ) : null}
            </span>
          </label>
        );
      })}
    </div>
  );
}
