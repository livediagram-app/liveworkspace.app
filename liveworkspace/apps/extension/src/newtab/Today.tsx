// The new tab's side of the day (extension.md "New tab"): calls on now with Join, and the person's cards due today.
// Cards open in their plan; ticking one off in place waits for a card write the extension can make (not yet).
import type { DueCard } from '../background/due';
import type { LiveCall } from '../shared/types';
import { AppIcon } from '../ui/AppIcon';
import { Button } from '../ui/Button';
import { useLoad } from '../ui/hooks';
import { rpc } from '../ui/rpc';

export function LiveCalls({ calls, className = '' }: { calls: LiveCall[]; className?: string }) {
  return (
    <section aria-label="Calls on now" className={`flex flex-col gap-3 ${className}`}>
      {calls.slice(0, 3).map((call) => (
        <div key={call.itemId} className="flex items-center gap-2.5">
          <AppIcon app={call.app} size={28} />
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-bold">{call.title}</div>
            <div className="truncate text-xs text-slate-600 dark:text-slate-400">
              Live now · {call.people} {call.people === 1 ? 'person' : 'people'}
              {call.names.length > 0 && ` · ${call.names.slice(0, 2).join(', ')}`}
            </div>
          </div>
          <Button tone="live" size="sm" onClick={() => void rpc.joinCall({ link: call.link })}>
            Join
          </Button>
        </div>
      ))}
    </section>
  );
}

export function DueToday({ viewer, className = '' }: { viewer: string; className?: string }) {
  const due = useLoad<DueCard[]>(() => rpc.dueCards({ viewer }), [viewer]);
  const cards = due.data ?? [];
  // Nothing due, or the read failed: the block steps aside rather than say so every morning.
  if (!due.loading && !cards.length) return null;
  const plans = [...new Set(cards.map((c) => c.itemTitle))];
  return (
    <section aria-labelledby="due-today" className={className}>
      <div className="mb-2.5 flex items-center justify-between gap-3">
        <h2 id="due-today" className="text-sm font-bold">
          Due Today
        </h2>
        {plans.length === 1 && (
          <span className="truncate text-xs text-slate-600 dark:text-slate-400">{plans[0]}</span>
        )}
      </div>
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
