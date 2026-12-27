// The panel beside any page that isn't one of the person's items (extension.md "Side panel" "Beside a page"): what
// the panel can do with the page (Ask AI, Capture, a drop onto a pinned item), then the person's work at a glance:
// calls on now, what waits in their Inbox, Pinned and Jump Back In as rows. A row opens its item in the panel.
import { useState } from 'react';
import type { Appearance, ItemView } from '../shared/types';
import { appNoun } from '../shared/apps';
import { AppIcon } from '../ui/AppIcon';
import { Button } from '../ui/Button';
import { useLoad } from '../ui/hooks';
import { CaptureIcon, PhoneIcon, PlusIcon, SparklesIcon } from '../ui/icons';
import { rpc } from '../ui/rpc';
import { ago } from '../ui/time';
import { InboxList, useInbox } from '../popup/InboxList';
import { openInTab } from './open-row';
import { carriesSomething, KIND_OF_APP } from './drop';
import type { TabContext } from './useTabContext';

type Props = {
  context: TabContext;
  appearance: Appearance;
  pins: ItemView[];
  pinsLoading: boolean;
  sending: string | null;
  onPick: (item: ItemView) => void;
  onDrop: (item: ItemView, data: DataTransfer) => void;
  onAddPin: () => void;
  onAskPage: () => void;
  onItemMenu?: (item: ItemView) => (e: React.MouseEvent) => void;
};

const HEADING =
  'mb-1.5 flex items-center gap-2 px-1 text-[11px] font-bold tracking-wide text-slate-500 uppercase dark:text-slate-400';

export function Overview({
  context,
  pins,
  pinsLoading,
  sending,
  onPick,
  onDrop,
  onAddPin,
  onAskPage,
  onItemMenu,
}: Props) {
  const home = useLoad(() => rpc.home({}), [], 'home:');
  const inbox = useInbox();
  const calls = home.data?.live ?? [];
  const recent = (home.data?.recent ?? []).filter((r) => !pins.some((p) => p.id === r.id));
  // Unread rows, not every row: the Inbox shows while anything in it is unread (extension.md "Side panel").
  const unread = inbox.data?.rows.filter((r) => r.unread).length ?? 0;

  return (
    <div className="min-h-0 flex-1 overflow-y-auto px-2.5 pt-3 pb-3">
      <section
        aria-label="This page"
        className="mx-1 mb-4 rounded-xl border border-slate-200 p-3 dark:border-slate-800"
      >
        <p className="text-[11px] font-bold tracking-wide text-slate-500 uppercase dark:text-slate-400">
          This page
        </p>
        <p className="mt-1 truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
          {context.kind === 'page' ? context.title || context.host : 'The tab beside the panel'}
        </p>
        {context.kind === 'page' && (
          <p className="truncate text-xs text-slate-500 dark:text-slate-400">{context.host}</p>
        )}
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          <Button size="sm" icon={<SparklesIcon size={14} />} onClick={onAskPage}>
            Ask AI About It
          </Button>
          <Button size="sm" icon={<CaptureIcon size={14} />} onClick={() => void rpc.capture()}>
            Capture
          </Button>
        </div>
        <p className="mt-2 text-[11px] leading-snug text-slate-500 dark:text-slate-400">
          Drag text, links or images from the page onto a pinned item to add them.
        </p>
      </section>

      {calls.length > 0 && (
        <section aria-label="Live now" className="mb-4">
          <h2 className={HEADING}>
            <span className="size-2 animate-pulse rounded-full bg-emerald-500" aria-hidden="true" />
            Live Now
          </h2>
          {calls.slice(0, 3).map((call) => (
            <div
              key={call.itemId}
              className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 hover:bg-slate-50 dark:hover:bg-slate-900"
            >
              <AppIcon app={call.app} size={22} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-semibold">{call.title}</p>
                <p className="truncate text-[11px] text-emerald-700 dark:text-emerald-400">
                  {call.people} {call.people === 1 ? 'person' : 'people'} in the call
                </p>
              </div>
              <Button
                size="sm"
                tone="live"
                icon={<PhoneIcon size={12} />}
                onClick={() => void rpc.joinCall({ link: call.link })}
              >
                Join
              </Button>
            </div>
          ))}
        </section>
      )}

      {unread > 0 && (
        <section aria-label="Inbox" className="mx-1 mb-4">
          <InboxList inbox={inbox} limit={5} openRow={openInTab} />
        </section>
      )}

      <section aria-label="Pinned" className="mb-4">
        <h2 className={HEADING}>
          Pinned
          <span className="flex-1" />
          <button
            type="button"
            onClick={onAddPin}
            className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-semibold tracking-normal text-slate-600 normal-case hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <PlusIcon size={12} />
            Pin an Item
          </button>
        </h2>
        {pinsLoading && !pins.length && (
          <div className="h-16 animate-shimmer rounded-lg bg-slate-100 dark:bg-slate-800" />
        )}
        {!pinsLoading && !pins.length && (
          <p className="px-1 text-xs text-slate-500 dark:text-slate-400">
            Pin the items you keep coming back to. Each takes a drop from the page.
          </p>
        )}
        <ul>
          {pins.map((item) => (
            <Row
              key={item.id}
              item={item}
              sending={sending === item.id}
              onPick={onPick}
              onDrop={onDrop}
              onMenu={onItemMenu}
            />
          ))}
        </ul>
      </section>

      <section aria-label="Jump Back In">
        <h2 className={HEADING}>Jump Back In</h2>
        {home.loading && !recent.length && (
          <div className="h-32 animate-shimmer rounded-lg bg-slate-100 dark:bg-slate-800" />
        )}
        <ul>
          {recent.slice(0, 10).map((item) => (
            <Row
              key={item.id}
              item={item}
              sending={sending === item.id}
              onPick={onPick}
              onDrop={onDrop}
              onMenu={onItemMenu}
            />
          ))}
        </ul>
      </section>
    </div>
  );
}

function Row({
  item,
  sending,
  onPick,
  onDrop,
  onMenu,
}: {
  item: ItemView;
  sending: boolean;
  onPick: (item: ItemView) => void;
  onDrop: (item: ItemView, data: DataTransfer) => void;
  onMenu?: (item: ItemView) => (e: React.MouseEvent) => void;
}) {
  const [over, setOver] = useState(false);
  const takes = Boolean(KIND_OF_APP[item.app]);
  const live = item.call ? 'In a call' : item.editor ? `${item.editor} is here` : null;
  return (
    <li>
      <button
        type="button"
        onClick={() => onPick(item)}
        onContextMenu={onMenu?.(item)}
        onDragOver={(e) => {
          if (!takes || !carriesSomething(e.dataTransfer.types)) return;
          e.preventDefault();
          e.dataTransfer.dropEffect = 'copy';
          setOver(true);
        }}
        onDragLeave={(e) => {
          // Moving over the area's own children fires a leave too.
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false);
        }}
        onDrop={(e) => {
          if (!takes) return;
          e.preventDefault();
          setOver(false);
          onDrop(item, e.dataTransfer);
        }}
        className={`flex w-full items-center gap-2.5 rounded-lg border px-2 py-1.5 text-left transition-colors ${
          over
            ? 'border-dashed border-violet-500 bg-violet-50 dark:border-violet-400 dark:bg-violet-950'
            : 'border-transparent hover:bg-slate-50 dark:hover:bg-slate-900'
        } ${sending ? 'animate-shimmer' : ''}`}
      >
        <AppIcon app={item.app} size={22} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13px] font-semibold text-slate-900 dark:text-slate-100">
            {item.title}
          </span>
          <span
            className={`block truncate text-[11px] ${live ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-500 dark:text-slate-400'}`}
          >
            {live ?? `${appNoun(item.app)} · ${ago(item.updatedAt)}`}
          </span>
        </span>
      </button>
    </li>
  );
}
