// The selected item, live (extension.md "Side panel" "The item, live"): its real editor framed at the panel's width
// when the app's page lets the extension frame it, else its live preview, its latest change and Open. A drag from the
// page over it shows where the drop lands.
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
import { canFrame } from './frame';
import { usePlace } from './useDropSend';

type Props = {
  item: ItemView;
  appearance: Appearance;
  pinned: boolean;
  sending: boolean;
  onPin: (on: boolean) => void;
  onDrop: (data: DataTransfer) => void;
};

export function ItemPane({ item, appearance, pinned, sending, onPin, onDrop }: Props) {
  const [framing, setFraming] = useState<{ url: string; ok: boolean } | null>(null);
  const frameable = framing?.url === item.url ? framing.ok : undefined;
  const [dragging, setDragging] = useState(false);
  const place = usePlace(item);
  const kind = KIND_OF_APP[item.app];
  const line = liveLine(item);

  useEffect(() => {
    let live = true;
    const url = item.url;
    void canFrame(url).then((ok) => {
      if (live) setFraming({ url, ok });
    });
    return () => {
      live = false;
    };
  }, [item.url]);

  // A drag over the framed editor goes to the frame's own page: the panel watches its whole document instead and lays
  // its drop zone over the frame from the first moment the drag crosses the panel's edge.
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
        {frameable ? (
          <iframe
            key={item.id}
            src={item.url}
            title={`${item.title}, live`}
            allow="clipboard-read; clipboard-write; fullscreen"
            className="size-full rounded-[10px] border-0 bg-white shadow-[0_0_0_1px_#e2e8f0] dark:bg-slate-900 dark:shadow-[0_0_0_1px_#334155]"
          />
        ) : (
          <Fallback item={item} appearance={appearance} checking={frameable === undefined} />
        )}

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

function Fallback({
  item,
  appearance,
  checking,
}: {
  item: ItemView;
  appearance: Appearance;
  checking: boolean;
}) {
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
    <div className="flex h-full flex-col overflow-y-auto" aria-busy={checking}>
      <div className="overflow-hidden rounded-[10px] shadow-[0_0_0_1px_#e2e8f0] dark:shadow-[0_0_0_1px_#334155]">
        <Preview
          item={item}
          appearance={appearance}
          fit="contain"
          className="aspect-[390/244] w-full"
        />
      </div>
      {latest && (
        <p className="mt-2.5 text-xs text-slate-600 dark:text-slate-300">
          {latest.who ? `${latest.who} ${latest.what}` : `Someone ${latest.what}`} ·{' '}
          {ago(latest.at)}
        </p>
      )}
      {!checking && (
        <div className="mt-3 flex items-center gap-3 rounded-[10px] bg-slate-50 p-3 dark:bg-slate-900">
          <p className="min-w-0 flex-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            This {appNoun(item.app).toLowerCase()} opens in its own tab to edit. The preview here
            stays current.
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
      )}
    </div>
  );
}
