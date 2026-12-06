// The selected item (extension.md "Side panel" "The item"): its live preview, re-read every minute while the panel is
// in view, its latest change and Open in a Tab to edit. Chrome sends no app's sign-in cookie into a frame inside an
// extension page, so the editor itself opens in a tab. A drag from the page over it shows where the drop lands.
import { useEffect, useState } from 'react';
import type { Appearance, ItemView } from '../shared/types';
import { appNoun } from '../shared/apps';
import { Avatar } from '../ui/Avatar';
import { Button, IconButton } from '../ui/Button';
import { TipButton } from '../ui/TipButton';
import { liveLine } from '../ui/ItemCard';
import { OpenIcon, StarIcon } from '../ui/icons';
import { Preview } from '../ui/Preview';
import { rpc } from '../ui/rpc';
import { ago } from '../ui/time';
import { carriesSomething, KIND_OF_APP, LANDS_AS } from './drop';
import { usePlace } from './useDropSend';
import { changeWords } from '../shared/latest';

type Props = {
  item: ItemView;
  appearance: Appearance;
  pinned: boolean;
  sending: boolean;
  onPin: (on: boolean) => void;
  onDrop: (data: DataTransfer) => void;
};

export function ItemPane({ item, appearance, pinned, sending, onPin, onDrop }: Props) {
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
        <TipButton
          label="Open in a Tab"
          side="bottom-end"
          onClick={() => void rpc.open({ url: item.url })}
          className="size-[30px]! border border-slate-200 dark:border-slate-700"
        >
          <OpenIcon />
        </TipButton>
      </div>

      <div className="relative min-h-0 flex-1 px-3.5 pb-3">
        <Live item={item} appearance={appearance} />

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
            className="absolute inset-x-3.5 top-0 bottom-3 flex flex-col items-center justify-center gap-1.5 rounded-[10px] border-2 border-dashed border-violet-600 bg-violet-50/95 p-6 text-center dark:border-violet-400 dark:bg-violet-950/90"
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
    <div className="flex h-full flex-col overflow-y-auto">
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
      <div className="mt-3 flex items-center gap-3 rounded-[10px] bg-slate-50 p-3 dark:bg-slate-900">
        <p className="min-w-0 flex-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          The preview follows every change. Edit this {appNoun(item.app).toLowerCase()} in its own
          tab.
        </p>
        <Button
          size="sm"
          tone="primary"
          icon={<OpenIcon />}
          onClick={() => void rpc.open({ url: item.url })}
        >
          Open
        </Button>
      </div>
    </div>
  );
}
