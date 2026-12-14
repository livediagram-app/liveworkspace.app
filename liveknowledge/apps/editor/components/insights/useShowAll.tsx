'use client';

// A card's long list on Insights (docs/specs/030-knowledgebase/blueprints/insights-ui.md "Caps"): the rows
// past the cap are not drawn until Show All is pressed, so the dashboard never grows with the data. Needs Attention's
// containers draw it as a left-aligned link under their rows (Work Tracker 1703 Option 1); the other cards centre it.
import { useCallback, useState } from 'react';
import { Button } from '@liveknowledge/ui';
import { RowChevronIcon } from './insights-icons';

export type ShowAllLook = 'centred' | 'link';

export function useShowAll<T>(rows: readonly T[], cap: number, look: ShowAllLook = 'centred') {
  const [open, setOpen] = useState(false);
  const capped = rows.length > cap;
  const fold = useCallback(() => setOpen(false), []);
  const onToggle = () => setOpen((was) => !was);
  return {
    shown: capped && !open ? rows.slice(0, cap) : rows,
    toggle: !capped ? null : look === 'link' ? (
      <ShowAllLink count={rows.length} open={open} onToggle={onToggle} />
    ) : (
      <ShowAllButton count={rows.length} open={open} onToggle={onToggle} />
    ),
    fold,
  };
}

type ToggleProps = { count: number; open: boolean; onToggle: () => void };

const toggleWords = (count: number, open: boolean) =>
  open ? 'Show Fewer' : `Show All ${count.toLocaleString('en')}`;

function ShowAllButton({ count, open, onToggle }: ToggleProps) {
  return (
    <div className="mt-2 flex justify-center border-t border-slate-100 pt-2 dark:border-slate-800">
      <Button
        variant="ghost"
        size="xs"
        aria-expanded={open}
        onClick={onToggle}
        className="cursor-pointer phone:min-h-11"
      >
        {toggleWords(count, open)}
      </Button>
    </div>
  );
}

// The link look: brand text with a chevron, its padding pulled back so the words line up with the rows above.
function ShowAllLink({ count, open, onToggle }: ToggleProps) {
  return (
    <button
      type="button"
      aria-expanded={open}
      onClick={onToggle}
      data-show-all-link=""
      className="-mb-1.5 -ml-2.5 mt-1 inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg px-2.5 text-[13px] font-semibold leading-none text-brand-700 motion-safe:transition-colors motion-safe:duration-micro hover:bg-brand-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 phone:min-h-11 dark:text-brand-300 dark:hover:bg-brand-500/10"
    >
      {toggleWords(count, open)}
      <span aria-hidden className={`flex ${open ? '-rotate-90' : ''}`}>
        <RowChevronIcon />
      </span>
    </button>
  );
}
