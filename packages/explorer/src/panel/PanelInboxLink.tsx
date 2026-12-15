'use client';

// The Inbox at the right of the editors' panel's foot (liveworkspace/docs/specs/004-index/one-explorer.md "The editors'
// panel: a mini dashboard"): the panel lists no Inbox of its own, so this opens the full Explorer's, with the count the
// page's sidebar and the editor's button draw (inbox-count.ts). Nothing where the app has no Inbox.

import { useExplorer } from '../explorer/context';
import { inboxBadge } from '../explorer/inbox/inbox-count';
import { FOCUS_RING } from '../ui/classes';
import { InboxIcon } from '../ui/icons';

const INBOX = { kind: 'inbox' } as const;

export function PanelInboxLink() {
  const { hasInbox, inbox, viewerId, viewHref, navigate } = useExplorer();
  if (!hasInbox) return null;
  const count = inboxBadge(inbox.data, viewerId);
  return (
    <a
      href={viewHref(INBOX)}
      data-panel-inbox-link=""
      aria-label={count ? `Inbox, ${count} waiting on you` : 'Inbox'}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
        e.preventDefault();
        navigate(INBOX);
      }}
      className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-md px-2 text-[13px] font-medium text-slate-600 transition duration-micro hover:bg-slate-100 hover:text-slate-900 pointer-coarse:h-11 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white ${FOCUS_RING}`}
    >
      <InboxIcon size={15} />
      Inbox
      {count ? (
        <span className="tabular-nums text-slate-500 dark:text-slate-400">{count}</span>
      ) : null}
    </a>
  );
}
