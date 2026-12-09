// The new tab's Due Today (extension.md "New tab"): the person's cards due today or overdue.
// Cards open in their plan; ticking one off in place waits for a card write the extension can make (not yet).
import type { DueCard } from '../background/due';
import { useLoad } from '../ui/hooks';
import { CalendarIcon } from '../ui/icons';
import { rpc } from '../ui/rpc';
import { PanelHead } from './Panels';

export function DueToday({ viewer, className = '' }: { viewer: string; className?: string }) {
  const due = useLoad<DueCard[]>(() => rpc.dueCards({ viewer }), [viewer]);
  const cards = due.data ?? [];
  // Nothing due, or the read failed: the block steps aside rather than say so every morning.
  if (!due.loading && !cards.length) return null;
  const plans = [...new Set(cards.map((c) => c.itemTitle))];
  const overdue = cards.filter((c) => c.overdue).length;
  return (
    <section aria-labelledby="due-today" className={className}>
      <PanelHead
        id="due-today"
        title="Due Today"
        icon={<CalendarIcon />}
        tone="violet"
        extra={cards.length ? `${cards.length}${overdue ? ` · ${overdue} overdue` : ''}` : null}
        action={
          plans.length === 1 ? (
            <span className="truncate text-xs text-slate-600 dark:text-slate-400">{plans[0]}</span>
          ) : null
        }
      />
      {due.loading && !cards.length && (
        <div className="h-24 animate-shimmer rounded-lg bg-slate-100 dark:bg-slate-800" />
      )}
      <ul>
        {cards.map((card) => (
          <li
            key={card.key}
            className="border-t border-slate-100 first:border-0 dark:border-slate-800"
          >
            <a
              href={card.url}
              className="flex items-center gap-2.5 py-2 text-[13px] hover:underline"
            >
              <span
                aria-hidden="true"
                className="size-2.5 shrink-0 rounded-full"
                style={{ background: card.column?.color ?? '#94a3b8' }}
              />
              <span className="min-w-0 flex-1 truncate">
                {card.ref && (
                  <span className="mr-1.5 text-slate-500 dark:text-slate-400">{card.ref}</span>
                )}
                {card.title}
              </span>
              <span
                className={`shrink-0 rounded px-1.5 py-0.5 text-[11px] font-bold ${card.overdue ? 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300' : 'bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-300'}`}
              >
                {card.overdue ? 'Overdue' : 'Today'}
              </span>
            </a>
            {plans.length > 1 && (
              <div className="-mt-1.5 pb-2 pl-5 text-[11px] text-slate-500 dark:text-slate-400">
                {card.itemTitle}
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
