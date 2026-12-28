'use client';

// The Search field at the head of the page tree (docs/specs/030-knowledgebase/search-and-ask.md "Search"): a press
// opens the universal search, this knowledgebase's results first, as Cmd or Ctrl K does. `compact` is the collapsed rail's, an icon alone; `trailing` puts a control inside the field at its right.
import type { ReactNode } from 'react';
import { HoverCard } from '@liveknowledge/ui';
import { knowledgeSearch } from '@/lib/knowledge/search-open';
import { SearchIcon } from './knowledge-icons';

const isMac = () =>
  typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform ?? '');

const open = () => knowledgeSearch.open();

export function SearchField({
  compact = false,
  trailing,
}: {
  compact?: boolean;
  // A control inside the field at its right-hand end (the phone sheet's Filter by Label); it may render nothing.
  trailing?: ReactNode;
}) {
  if (compact)
    return (
      <HoverCard title="Search" description="This knowledgebase first, then everything else.">
        <button
          type="button"
          aria-label="Search"
          aria-haspopup="dialog"
          data-knowledge-search-door=""
          onClick={open}
          className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-md text-slate-500 motion-safe:transition-colors motion-safe:duration-micro hover:bg-slate-200/70 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-brand-600 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
        >
          <SearchIcon />
        </button>
      </HoverCard>
    );
  const shortcut = (
    <kbd
      aria-hidden
      className="shrink-0 rounded border border-slate-200 px-1 font-sans text-[11px] text-slate-500 phone:hidden dark:border-slate-700 dark:text-slate-400"
    >
      {isMac() ? '⌘K' : 'Ctrl K'}
    </kbd>
  );
  if (trailing === undefined)
    return (
      <button
        type="button"
        aria-label="Search"
        aria-haspopup="dialog"
        aria-keyshortcuts="Meta+K Control+K"
        data-knowledge-search-door=""
        onClick={open}
        className="flex h-9 w-full cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 text-left text-[13px] text-slate-500 motion-safe:transition-colors motion-safe:duration-micro hover:border-slate-300 hover:text-slate-700 focus-visible:outline-2 focus-visible:outline-brand-600 phone:h-11 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-400 dark:hover:border-slate-600 dark:hover:text-slate-200"
      >
        <SearchIcon className="shrink-0" />
        <span className="min-w-0 flex-1 truncate">Search</span>
        {shortcut}
      </button>
    );
  // With a control at its right-hand end (the phone sheet's Filter by Label, Work Tracker 2020): the field is the box,
  // the search door fills it up to the control, and the box takes the door's hover and focus ring, so it reads as one
  // field. The control is a sibling, never inside the door (a button in a button), and the door's text truncates
  // before it, so the two never overlap.
  return (
    <div
      data-knowledge-search-field=""
      className="flex h-9 w-full items-center rounded-lg border border-slate-200 bg-white motion-safe:transition-colors motion-safe:duration-micro has-[[data-knowledge-search-door]:hover]:border-slate-300 has-[[data-knowledge-search-door]:focus-visible]:outline-2 has-[[data-knowledge-search-door]:focus-visible]:outline-brand-600 phone:h-11 dark:border-slate-700 dark:bg-slate-950 dark:has-[[data-knowledge-search-door]:hover]:border-slate-600"
    >
      <button
        type="button"
        aria-label="Search"
        aria-haspopup="dialog"
        aria-keyshortcuts="Meta+K Control+K"
        data-knowledge-search-door=""
        onClick={open}
        className="flex h-full min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-l-lg pl-2.5 pr-2 text-left text-[13px] text-slate-500 outline-none motion-safe:transition-colors motion-safe:duration-micro hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
      >
        <SearchIcon className="shrink-0" />
        <span className="min-w-0 flex-1 truncate">Search</span>
        {shortcut}
      </button>
      <div
        data-knowledge-search-trailing=""
        className="flex shrink-0 items-center pr-1 empty:hidden"
      >
        {trailing}
      </div>
    </div>
  );
}
