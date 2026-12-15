// The Inbox card's states drawn in its frame (inbox-reading.md "States"): loading, and a card that can't be shown.
// Small and static, so the card page's status paths load none of the card panel.
import type { CardGoneReason } from '@liveplanner/api-schema';

export function InboxCardLoading() {
  return (
    <div
      role="status"
      aria-label="Loading the card"
      data-inbox-card-loading=""
      className="flex flex-1 flex-col gap-4 p-6"
    >
      <div className="h-7 w-2/3 animate-pulse rounded-lg bg-slate-100 motion-reduce:animate-none dark:bg-slate-800" />
      <div className="h-8 w-full animate-pulse rounded-lg bg-slate-100 motion-reduce:animate-none dark:bg-slate-800" />
      <div className="h-24 w-full animate-pulse rounded-xl bg-slate-100 motion-reduce:animate-none dark:bg-slate-800" />
      <div className="h-16 w-5/6 animate-pulse rounded-xl bg-slate-100 motion-reduce:animate-none dark:bg-slate-800" />
    </div>
  );
}

export function InboxCardGone({ reason }: { reason: CardGoneReason }) {
  return (
    <div
      role="status"
      data-inbox-card-gone={reason}
      className="flex flex-1 flex-col items-center justify-center gap-1 p-8 text-center"
    >
      <p className="text-[15px] font-semibold text-slate-900 dark:text-slate-100">
        {reason === 'deleted' ? 'This card was deleted' : 'You can’t open this card any more'}
      </p>
      <p className="max-w-sm text-[13px] text-slate-600 dark:text-slate-400">
        {reason === 'deleted'
          ? 'Someone moved it to the Trash, or it left the plan. Mark the row Done to clear it.'
          : 'Your access to its plan has changed. Mark the row Done to clear it.'}
      </p>
    </div>
  );
}
