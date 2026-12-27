// The Inbox in the popup (extension.md "Toolbar popup"): the newest rows, Reply in place on a thread, Mark All Read.
import { useState } from 'react';
import { isComposingKey } from '@liveworkspace/ui/composing-key';
import type { InboxRowView } from '../shared/types';
import { AppIcon } from '../ui/AppIcon';
import { Avatar } from '../ui/Avatar';
import { Button } from '../ui/Button';
import { useLoad } from '../ui/hooks';
import { SendIcon } from '../ui/icons';
import { rpc } from '../ui/rpc';
import { ago } from '../ui/time';

/** The Inbox's newest rows and unread count, read once and shared by the list and whatever shows the count. */
export function useInbox() {
  return useLoad(() => rpc.inbox(), [], 'inbox');
}

type Props = {
  inbox: ReturnType<typeof useInbox>;
  limit?: number;
  /** Under a tab named Inbox already: no heading, only Mark All Read. */
  bare?: boolean;
  /** Mark All Read is the host's (the new tab puts it in its panel's header). */
  hostMarksRead?: boolean;
  /** How a row opens its address: the popup's way (a tab, then the popup closes) unless the host says. */
  openRow?: (url: string) => void;
};

/** The popup's way to open a row: a tab beside the page, then the popup closes. Only the popup may close itself: in
 *  the side panel `window.close()` closes the panel, and on the new tab the tab itself. */
export function openFromPopup(url: string): void {
  void rpc.open({ url });
  window.close();
}

export function InboxList({
  inbox,
  limit = 4,
  bare = false,
  hostMarksRead = false,
  openRow = openFromPopup,
}: Props) {
  const [replying, setReplying] = useState<string | null>(null);
  const rows = inbox.data?.rows ?? [];
  const count = inbox.data?.count ?? 0;
  const markAll =
    count > 0 && !hostMarksRead ? (
      <button
        type="button"
        className="text-[11px] font-semibold tracking-normal text-slate-600 normal-case hover:text-slate-900 hover:underline dark:text-slate-300 dark:hover:text-white"
        onClick={() => void rpc.markAllRead().then(inbox.reload)}
      >
        Mark All Read
      </button>
    ) : null;

  return (
    <section aria-label="Inbox" className="flex flex-col">
      {bare ? (
        markAll && <div className="mb-1 flex justify-end">{markAll}</div>
      ) : (
        <h2 className="mb-1.5 flex items-center gap-2 text-[11px] font-bold tracking-wide text-slate-500 uppercase dark:text-slate-400">
          Inbox
          {count > 0 && (
            <span className="rounded-full bg-red-600 px-1.5 py-px text-[10px] font-bold text-white normal-case">
              {count}
            </span>
          )}
          <span className="flex-1" />
          {markAll}
        </h2>
      )}
      {inbox.loading && !rows.length && (
        <div className="h-24 animate-shimmer rounded-lg bg-slate-100 dark:bg-slate-800" />
      )}
      {!inbox.loading && !rows.length && (
        <p className="rounded-lg bg-slate-50 px-3 py-4 text-center text-xs text-slate-500 dark:bg-slate-900 dark:text-slate-400">
          You’re all caught up.
        </p>
      )}
      <ul className="flex flex-col">
        {rows.slice(0, limit).map((row) => (
          <InboxRow
            key={row.key}
            row={row}
            replying={replying === row.key}
            onReply={() => setReplying(replying === row.key ? null : row.key)}
            onDone={() => {
              setReplying(null);
              inbox.reload();
            }}
            onOpen={openRow}
          />
        ))}
      </ul>
    </section>
  );
}

export function InboxRow({
  row,
  replying,
  onReply,
  onDone,
  onOpen = openFromPopup,
}: {
  row: InboxRowView;
  replying: boolean;
  onReply: () => void;
  onDone: () => void;
  onOpen?: (url: string) => void;
}) {
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState(false);

  const open = () => {
    void rpc.markRead({ key: row.key, at: row.at });
    onOpen(row.url);
  };
  const send = async () => {
    if (!text.trim()) return;
    setSending(true);
    setFailed(false);
    try {
      await rpc.reply({ row, text });
      await rpc.markRead({ key: row.key, at: row.at });
      setText('');
      onDone();
    } catch {
      setFailed(true);
    } finally {
      setSending(false);
    }
  };

  return (
    <li className="border-b border-slate-100 py-2 last:border-0 dark:border-slate-800">
      <div className="flex gap-2.5">
        <div className="relative">
          <Avatar name={row.who} colour={row.colour} size={28} />
          <span className="absolute -right-1 -bottom-1 rounded-[5px] bg-white p-px dark:bg-slate-950">
            <AppIcon app={row.app} size={14} />
          </span>
        </div>
        <button type="button" onClick={open} className="min-w-0 flex-1 text-left">
          <div className="text-xs leading-snug text-slate-700 dark:text-slate-200">
            <b className="font-semibold text-slate-900 dark:text-white">{row.who}</b> {row.text}{' '}
            <span className="font-medium text-slate-900 dark:text-white">{row.itemTitle}</span>
          </div>
          {row.quote && (
            <div className="mt-0.5 line-clamp-2 text-xs text-slate-500 dark:text-slate-400">
              “{row.quote}”
            </div>
          )}
          <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">{ago(row.at)}</div>
        </button>
        {row.unread && (
          <span aria-label="Unread" className="mt-1.5 size-2 shrink-0 rounded-full bg-red-600" />
        )}
      </div>
      {row.canReply && !replying && (
        <div className="mt-1 pl-[38px]">
          <button
            type="button"
            onClick={onReply}
            className="text-[11px] font-semibold text-slate-600 hover:text-slate-900 hover:underline dark:text-slate-300 dark:hover:text-white"
          >
            Reply
          </button>
        </div>
      )}
      {replying && (
        <form
          className="mt-1.5 flex items-center gap-1.5 pl-[38px]"
          onSubmit={(e) => {
            e.preventDefault();
            void send();
          }}
        >
          <input
            autoFocus
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) =>
              e.key === 'Escape' && !isComposingKey(e) && (e.stopPropagation(), onReply())
            }
            aria-label={`Reply to ${row.who}`}
            placeholder={`Reply to ${row.who.split(' ')[0]}`}
            className="h-8 min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-2.5 text-xs outline-none focus:border-slate-900 dark:border-slate-600 dark:bg-slate-900 dark:focus:border-slate-200"
          />
          <Button
            type="submit"
            tone="primary"
            size="sm"
            disabled={sending || !text.trim()}
            aria-label="Send reply"
            icon={<SendIcon size={12} />}
          />
        </form>
      )}
      {failed && (
        <p className="mt-1 pl-[38px] text-[11px] text-red-700 dark:text-red-400">
          That reply didn’t send. Try again.
        </p>
      )}
    </li>
  );
}
