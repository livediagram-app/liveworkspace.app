import type { SearchLeadGroup, SearchLeadItem } from './search-lead-group';

/** The host's own first group in the search panel, whose rows the panel's highlight runs through first. */
export function SearchLeadRows({
  lead,
  activeIndex,
  rowLit,
  optionId,
  onSelect,
  onPoint,
}: {
  lead: SearchLeadGroup;
  activeIndex: number;
  /** The Ask AI row holds the highlight instead. */
  rowLit: boolean;
  optionId: (index: number) => string;
  onSelect: (item: SearchLeadItem) => void;
  onPoint: (index: number) => void;
}) {
  return (
    <div
      role="group"
      aria-label={lead.filter ? `${lead.label}, ${lead.filter.text}` : lead.label}
      aria-busy={lead.busy === true}
      data-search-lead=""
    >
      {lead.filter ? (
        // The label filter the group follows, and the way to clear it (search-and-ask.md "By label").
        <div className="flex items-center gap-2 px-3 pb-1 pt-2">
          <p
            aria-hidden
            className="min-w-0 truncate text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400"
          >
            {lead.label}
            <span className="font-medium normal-case tracking-normal"> · {lead.filter.text}</span>
          </p>
          <button
            type="button"
            data-search-lead-clear=""
            onClick={lead.filter.onClear}
            className="ml-auto shrink-0 cursor-pointer rounded px-1.5 py-0.5 text-[11px] font-medium text-brand-700 hover:bg-brand-50 focus-visible:outline-2 focus-visible:outline-brand-600 phone:min-h-11 dark:text-brand-300 dark:hover:bg-brand-500/15"
          >
            Clear Label Filter
          </button>
        </div>
      ) : (
        <p
          aria-hidden
          className="px-3 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400"
        >
          {lead.label}
        </p>
      )}
      {lead.items.map((item, idx) => {
        const active = idx === activeIndex && !rowLit;
        return (
          <button
            key={item.id}
            id={optionId(idx)}
            type="button"
            role="option"
            aria-selected={active}
            tabIndex={-1}
            onClick={() => onSelect(item)}
            onMouseEnter={() => onPoint(idx)}
            className={`flex w-full cursor-pointer items-start gap-2 px-3 py-1.5 text-left phone:min-h-11 ${
              active
                ? 'bg-brand-100 dark:bg-brand-500/15'
                : 'hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            {item.content}
          </button>
        );
      })}
      {lead.note ? (
        <p
          role={lead.alert ? 'alert' : undefined}
          data-search-lead-note=""
          className="px-3 py-1.5 text-xs text-slate-600 dark:text-slate-300"
        >
          {lead.note}
        </p>
      ) : null}
    </div>
  );
}
