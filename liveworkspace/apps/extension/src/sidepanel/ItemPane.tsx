// One item in the panel (extension.md "Side panel" "The item"). Open in the tab beside it: the panel is its companion,
// no preview (the person is looking at it), what is waiting for them on it and its Activity. Picked from the panel:
// its live preview, re-read every minute while in view, with Open. Either way a drag from the page lands on it.
import { useEffect, useState } from 'react';
import type { Appearance, ItemView } from '../shared/types';
import { appNoun } from '../shared/apps';
import { Avatar } from '../ui/Avatar';
import { IconButton } from '../ui/Button';
import { copyText } from '../ui/clipboard';
import { TipButton } from '../ui/TipButton';
import { liveLine } from '../ui/ItemCard';
import { LinkIcon, OpenIcon, StarIcon } from '../ui/icons';
import { Preview } from '../ui/Preview';
import { rpc } from '../ui/rpc';
import { ago } from '../ui/time';
import { carriesSomething, KIND_OF_APP, LANDS_AS } from './drop';
import { usePlace } from './useDropSend';
import { changeWords } from '../shared/latest';
import { InboxRow } from '../popup/InboxList';
import { openInTab } from './open-row';
import { useLoad } from '../ui/hooks';
import { Activity } from './Activity';

type Props = {
  item: ItemView;
  /** Open in the tab beside the panel: no preview, it is on screen already. */
  inTab: boolean;
  appearance: Appearance;
  pinned: boolean;
  sending: boolean;
  onPin: (on: boolean) => void;
  onDrop: (data: DataTransfer) => void;
};

export function ItemPane({ item, inTab, appearance, pinned, sending, onPin, onDrop }: Props) {
  const [dragging, setDragging] = useState(false);
  const place = usePlace(item);
  const kind = KIND_OF_APP[item.app];
  const line = liveLine(item);

  // The panel watches its whole document and lays its drop zone over the item from the first moment a drag crosses the
  // panel's edge.
  useEffect(() => {
    if (!kind) return;
    let depth = 0;
    const enter = (e: DragEvent) => {
      if (!e.dataTransfer || !carriesSomething(Array.from(e.dataTransfer.types))) return;
      depth += 1;
      setDragging(true);
    };
    const leave = () => {
      depth = Math.max(0, depth - 1);
      if (depth === 0) setDragging(false);
    };
    const end = () => {
      depth = 0;
      setDragging(false);
    };
    document.addEventListener('dragenter', enter);
    document.addEventListener('dragleave', leave);
    document.addEventListener('drop', end);
    document.addEventListener('dragend', end);
    return () => {
      document.removeEventListener('dragenter', enter);
      document.removeEventListener('dragleave', leave);
      document.removeEventListener('drop', end);
      document.removeEventListener('dragend', end);
    };
  }, [kind]);

  const where = place
    ? place.partName
      ? `${place.title} › ${place.partName}`
      : place.title
    : item.title;

  return (
    <section aria-label={item.title} className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center gap-2.5 px-3.5 pt-3 pb-2">
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-base font-bold text-slate-900 dark:text-slate-50">
            {item.title}
          </h1>
          <p
            className={`truncate text-xs ${line.live ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-500 dark:text-slate-400'}`}
          >
            {line.live ? `${appNoun(item.app)} · ${line.text}` : line.text}
          </p>
        </div>
        {item.editor && (
          <span aria-label={`${item.editor} is here`} role="img">
            <Avatar
              name={item.editor}
              size={26}
              ring={appearance === 'dark' ? '#0f172a' : '#ffffff'}
            />
          </span>
        )}
        <IconButton
          label={pinned ? 'Unpin' : 'Pin'}
          onClick={() => onPin(!pinned)}
          className={pinned ? 'text-amber-500 dark:text-amber-400' : ''}
        >
          <StarIcon size={16} style={pinned ? { fill: 'currentColor' } : undefined} />
        </IconButton>
        <IconButton label="Copy Link" side="bottom-end" onClick={() => void copyText(item.url)}>
          <LinkIcon size={16} />
        </IconButton>
        {!inTab && (
          <TipButton
            label="Open in a Tab"
            side="bottom-end"
            onClick={() => void rpc.open({ url: item.url })}
            className="size-[30px]! border border-slate-200 dark:border-slate-700"
          >
            <OpenIcon />
          </TipButton>
        )}
      </div>

      <div className="relative min-h-0 flex-1 overflow-y-auto">
        {!inTab && (
          <div className="px-3.5 pb-3">
            <Live item={item} appearance={appearance} />
          </div>
        )}
        <ForYou itemId={item.id} />
        <Activity itemId={item.id} updatedAt={item.updatedAt} />

        {kind && (dragging || sending) && (
          <div
            data-testid="drop-zone"
            onDragOver={(e) => {
              e.preventDefault();
              e.dataTransfer.dropEffect = 'copy';
            }}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              onDrop(e.dataTransfer);
            }}
            className="absolute inset-x-3.5 top-0 bottom-3 z-10 flex flex-col items-center justify-center gap-1.5 rounded-[10px] border-2 border-dashed border-violet-600 bg-violet-50/95 p-6 text-center dark:border-violet-400 dark:bg-violet-950/90"
          >
            <span className="text-sm font-semibold text-violet-900 dark:text-violet-100">
              {sending ? 'Adding…' : `Drop to add ${LANDS_AS[kind]}`}
            </span>
            <span className="text-xs text-violet-800 dark:text-violet-200">
              {place === null
                ? `${item.title} can’t take a drop`
                : `In ${where}, with this page’s link`}
            </span>
          </div>
        )}
      </div>
    </section>
  );
}

const REFRESH_MS = 60_000;

// The item as the index has it now: read again every minute while the panel is in view, so the preview follows edits.
function useFresh(item: ItemView): ItemView {
  const [fresh, setFresh] = useState<ItemView | null>(null);
  useEffect(() => {
    let live = true;
    const read = () => {
      if (document.visibilityState !== 'visible') return;
      void rpc.item({ id: item.id }).then(
        (next) => live && next && setFresh(next),
        () => undefined,
      );
    };
    const timer = setInterval(read, REFRESH_MS);
    document.addEventListener('visibilitychange', read);
    return () => {
      live = false;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', read);
    };
  }, [item.id]);
  return fresh?.id === item.id && fresh.updatedAt > item.updatedAt ? fresh : item;
}

function Live({ item: given, appearance }: { item: ItemView; appearance: Appearance }) {
  const item = useFresh(given);
  const [latest, setLatest] = useState<{ who: string | null; what: string; at: number } | null>(
    null,
  );
  useEffect(() => {
    let live = true;
    void rpc.latest({ id: item.id }).then(
      (l) => live && setLatest(l),
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, [item.id, item.updatedAt]);
  return (
    <div className="flex flex-col">
      <button
        type="button"
        aria-label={`Open ${item.title} in a tab`}
        onClick={() => void rpc.open({ url: item.url })}
        className="group block cursor-pointer overflow-hidden rounded-[10px] shadow-[0_0_0_1px_#e2e8f0] transition-shadow hover:shadow-[0_0_0_2px_#94a3b8] dark:shadow-[0_0_0_1px_#334155]"
      >
        <Preview
          item={item}
          appearance={appearance}
          fit="contain"
          className="aspect-[390/244] w-full transition-transform duration-300 group-hover:scale-[1.015]"
        />
      </button>
      {latest && (
        <p className="mt-2.5 text-xs text-slate-600 dark:text-slate-300">
          {changeWords(latest)} · {ago(latest.at)}
        </p>
      )}
    </div>
  );
}

/** What is waiting for the person on this item: its unread Inbox rows, each with Reply where it can take one. */
function ForYou({ itemId }: { itemId: string }) {
  const inbox = useLoad(() => rpc.inbox(), [itemId], 'inbox');
  const [replying, setReplying] = useState<string | null>(null);
  const rows = (inbox.data?.rows ?? []).filter((r) => r.itemId === itemId && r.unread);
  if (!rows.length) return null;
  return (
    <section
      aria-labelledby="for-you"
      className="mx-3.5 mb-3 rounded-xl border border-red-200 bg-white px-3 pt-2 pb-1 dark:border-red-900/60 dark:bg-slate-900"
    >
      <h2
        id="for-you"
        className="text-[11px] font-bold tracking-wide text-red-800 uppercase dark:text-red-300"
      >
        For You · {rows.length}
      </h2>
      <ul>
        {rows.map((row) => (
          <InboxRow
            key={row.key}
            row={row}
            replying={replying === row.key}
            onReply={() => setReplying(replying === row.key ? null : row.key)}
            onDone={() => {
              setReplying(null);
              inbox.reload();
            }}
            // A tab beside the panel; the panel stays open.
            onOpen={openInTab}
          />
        ))}
      </ul>
    </section>
  );
}
