'use client';

// A bar of tabs that share its width, one chosen at a time: the app switcher's categories on a phone, the Explorer's
// Which Apps sheet, and the front door's orbit (`look="hero"`, a floating pill). A tab list to assistive technology, or,
// inside a menu (`inMenu`), a set of `menuitemradio`s, the only such control a menu may hold. Left and Right move and
// choose, round at the ends; the chosen tab is the bar's one Tab stop.

import type { KeyboardEvent } from 'react';
import { isPlainKey } from './rows';
import type { ListGroup } from './StackedLists';

export const tabId = (base: string, id: string) => `${base}-${id}-tab`;
export const tabPanelId = (base: string, id: string) => `${base}-${id}-panel`;

const BARS = {
  track: 'rounded-xl bg-slate-200/80 p-1 dark:bg-black/25',
  hero: 'rounded-full border border-slate-200 bg-white p-1 shadow-lg shadow-slate-900/10 dark:border-slate-700 dark:bg-slate-900 dark:shadow-black/40',
};
const TAB =
  'flex flex-1 cursor-pointer items-center justify-center whitespace-nowrap font-semibold outline-none transition-colors duration-micro focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900';
const TABS = {
  track: 'h-11 rounded-lg text-sm',
  hero: 'h-11 rounded-full px-3 text-[13px] min-[360px]:px-5 sm:px-6 sm:text-sm',
};
const ON = {
  track: 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white',
  hero: 'bg-slate-900 text-white dark:bg-white dark:text-slate-900',
};
const OFF =
  'text-slate-600 hover:text-slate-900 active:text-slate-900 dark:text-slate-300 dark:hover:text-white dark:active:text-white';

export function TabBar({
  tabs,
  value,
  onChange,
  label,
  idBase,
  inMenu = false,
  look = 'track',
  className = '',
}: {
  tabs: readonly ListGroup[];
  value: string;
  onChange: (id: string) => void;
  label: string;
  // Names each tab and the panel it controls (tabId, tabPanelId).
  idBase: string;
  inMenu?: boolean;
  look?: keyof typeof BARS;
  className?: string;
}) {
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!isPlainKey(e)) return;
    const at = tabs.findIndex(({ id }) => id === value);
    const last = tabs.length - 1;
    const to =
      e.key === 'ArrowRight'
        ? (at + 1) % tabs.length
        : e.key === 'ArrowLeft'
          ? (at + last) % tabs.length
          : e.key === 'Home' && !inMenu
            ? 0
            : e.key === 'End' && !inMenu
              ? last
              : -1;
    const next = tabs[to];
    if (!next) return;
    e.preventDefault();
    e.currentTarget.querySelectorAll<HTMLElement>('[data-tab]')[to]?.focus({ preventScroll: true });
    onChange(next.id);
  };
  return (
    <div
      role={inMenu ? 'group' : 'tablist'}
      aria-label={label}
      data-arrow-row=""
      onKeyDown={onKeyDown}
      className={`flex ${BARS[look]} ${className}`}
    >
      {tabs.map(({ id, name }) => {
        const on = id === value;
        return (
          <button
            key={id}
            type="button"
            id={tabId(idBase, id)}
            data-tab={id}
            data-arrow="tab"
            data-arrow-current={on ? '' : undefined}
            {...(inMenu
              ? { role: 'menuitemradio', 'aria-checked': on, tabIndex: -1 }
              : {
                  role: 'tab',
                  'aria-selected': on,
                  'aria-controls': tabPanelId(idBase, id),
                  tabIndex: on ? 0 : -1,
                })}
            onClick={() => onChange(id)}
            className={`${TAB} ${TABS[look]} ${on ? ON[look] : OFF}`}
          >
            {name}
          </button>
        );
      })}
    </div>
  );
}
