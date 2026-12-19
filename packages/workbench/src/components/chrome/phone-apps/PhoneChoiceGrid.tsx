'use client';

// A section of the phone's Apps drawer that picks one of a few (liveworkspace/docs/specs/011-workbench/
// phone-apps-drawer.md "The app's section"): livediagram's Editor mode and every palette's Selection mode (Work Tracker
// 1989) draw it, so the two read as one family. A labelled radio group of 44 px tiles, three to a row on a slate well,
// each its glyph in a 24 px well beside its name, the current one raised and marked. A press on another closes the
// drawer first, then chooses, so what it changes shows. An option marked `action` (Zen) is a plain button of the same
// look: it does something rather than being something, so it is never the one checked.
import { useId, type ReactNode } from 'react';
import { SWITCH_FOCUS } from '../../primitives/SwitchMenu';
import { useClosePhoneApps } from './phone-apps-section';

export type PhoneChoice<T extends string = string> = {
  id: T;
  label: string;
  icon: ReactNode;
  /** The glyph well's colours (an editor mode's tint); a neutral well without. */
  tint?: string;
  /** Does something rather than being a choice (Zen): a button, never checked. */
  action?: boolean;
};

// The glyph well without a tint of its own: the strip's neutral ink on a quiet slate.
const NEUTRAL_WELL = 'bg-slate-200/80 text-slate-700 dark:bg-slate-900/50 dark:text-slate-200';
// Any glyph inside fits the well, whatever size the set draws it at.
const GLYPH = '[&_svg]:size-[14px]';

export function PhoneChoiceGrid<T extends string>({
  label,
  choices,
  value,
  onChoose,
  attrs,
}: {
  label: string;
  choices: readonly PhoneChoice<T>[];
  value: T;
  onChoose: (id: T) => void;
  /** Data attributes for the group (`data-phone-mode-picker`). */
  attrs?: Record<`data-${string}`, string>;
}) {
  const labelId = useId();
  const closeDrawer = useClosePhoneApps();
  return (
    <div className="flex flex-col gap-2">
      <span id={labelId} className="text-xs font-medium text-slate-600 dark:text-slate-300">
        {label}
      </span>
      <div
        role="radiogroup"
        aria-labelledby={labelId}
        {...attrs}
        className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800"
      >
        {choices.map((choice) => {
          const on = !choice.action && choice.id === value;
          return (
            <button
              key={choice.id}
              type="button"
              {...(choice.action ? {} : { role: 'radio', 'aria-checked': on })}
              data-choice={choice.id}
              onClick={() => {
                if (on) return;
                closeDrawer();
                onChoose(choice.id);
              }}
              className={`flex h-11 min-w-0 cursor-pointer items-center justify-center gap-2 rounded-lg px-1 text-[13px] transition-colors ${SWITCH_FOCUS} ${
                on
                  ? 'bg-white font-semibold text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white'
                  : 'font-medium text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              <span
                aria-hidden
                className={`flex size-6 shrink-0 items-center justify-center rounded-md ${GLYPH} ${choice.tint ?? NEUTRAL_WELL}`}
              >
                {choice.icon}
              </span>
              <span className="truncate">{choice.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
