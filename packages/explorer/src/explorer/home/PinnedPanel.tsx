'use client';

// Pinned (one-explorer.md "Pinned"): up to six items the person chose, in their order, as tiles with a preview, and
// dashed places for the rest ("Pin from any item's menu"). A pinned item in a live call, or edited by someone else
// within Live Now's window, wears the red Live mark. Reorder turns on Move Earlier and Move Later on each tile (keys and
// touch) and a drag by the tile's grip; the order is laid as it changes, and Done saves it.

import { useShownFiles } from '../../files/context';
import { useCallback, useMemo, useRef, useState, type ReactNode } from 'react';
import { Button, Tooltip } from '@liveworkspace/ui';
import { PINS_MAX } from '@liveworkspace/index-client';
import type { ShownItem } from '../../data/overlay';
import { FOCUS_RING, MUTED, SKELETON } from '../../ui/classes';
import { useNow } from '../../time';
import { HomeFailed } from '../HomeSection';
import { quoted } from '../../quoted';
import { moveId, stepId } from './dashboard';
import { DashEmpty } from './DashEmpty';
import { DashPanel } from './DashPanel';
import { HomeItemMenu, HomeItemName, LiveMark, useHomeItem, type LiveInfo } from './HomeItem';
import { DOG_EAR_OPEN, DogEar, FilePaper, PreviewFaces } from '../FileCard';
import { AppCoin, ChangedDot, FileLineText, MarkCoin, useFileFacts } from '../FileMarks';
import { CloseSmallIcon, GripIcon, MoveLeftIcon, MoveRightIcon, PinIcon } from './home-icons';
import { startDrag } from './drag-session';
import { layoutRect, useFlip, usePointerDrag, type DragPoint } from './motion';
import { usePins } from './pins';
import { ItemMark } from '../../files/FileSign';

const TILE_ICON_BUTTON = `inline-flex size-7 cursor-pointer items-center justify-center rounded-lg bg-white/95 text-slate-600 shadow-sm ring-1 ring-slate-200 transition duration-micro hover:text-slate-900 disabled:cursor-default disabled:opacity-40 dark:bg-slate-900/95 dark:text-slate-300 dark:ring-slate-700 dark:hover:text-white ${FOCUS_RING}`;

/** How its tiles stand: `row`, three by two at the height of the top row; `wide`, in the main column, three by two or one
 *  row of six where that fits; `narrow`, in the side column, two across and only as many rows as the pins need. */
export type PinnedLook = 'row' | 'wide' | 'narrow';

const GRID: Record<PinnedLook, string> = {
  row: 'grid-cols-3',
  // A column's last widget stretches to its foot: the tiles keep their height.
  wide: 'content-start grid-cols-3 @[52rem]:grid-cols-6',
  narrow: 'content-start grid-cols-2',
};

export function PinnedPanel({
  look = 'row',
  pins,
  loading,
  failed,
  onRetry,
  liveOf,
  small,
  draggable = true,
  suggest = null,
  editBar,
  className = '',
}: {
  look?: PinnedLook;
  pins: readonly ShownItem[];
  loading: boolean;
  failed: boolean;
  onRetry: () => void;
  liveOf: (id: string) => LiveInfo | null;
  /** A phone's small tiles. */
  small: boolean;
  /** Whether Reorder offers a drag grip; one column (a phone, a narrow pane) moves pins by Move Earlier and Later. */
  draggable?: boolean;
  /** With nothing pinned, the item the empty panel offers to pin (Continue's). */
  suggest?: ShownItem | null;
  /** Edit Layout's bar, while arranging. */
  editBar?: ReactNode;
  className?: string;
}) {
  const store = usePins();
  const [draft, setDraft] = useState<string[] | null>(null);
  const reordering = draft !== null;
  useShownFiles(pins);
  const byId = useMemo(() => new Map(pins.map((p) => [p.id, p])), [pins]);
  const shown = useMemo(
    () => (draft ? draft.flatMap((id) => byId.get(id) ?? []) : [...pins]),
    [draft, byId, pins],
  );
  const grid = useRef<HTMLUListElement>(null);
  useFlip(grid, [shown.map((p) => p.id).join()]);
  const [announce, setAnnounce] = useState('');

  const done = () => {
    if (draft && draft.join() !== pins.map((p) => p.id).join()) store.reorder(draft);
    setDraft(null);
  };
  const step = (item: ShownItem, by: -1 | 1) => {
    if (!draft) return;
    const next = stepId(draft, item.id, by);
    setDraft(next);
    setAnnounce(
      `${item.title || 'Untitled'} moved to place ${next.indexOf(item.id) + 1} of ${next.length}.`,
    );
  };

  // The drop place: the slot whose centre is nearest the pointer, the dragged tile's own slot too (by layout, its drag
  // and any slide left out), so the order settles once the tile sits in the nearest slot.
  const over = useCallback((point: DragPoint) => {
    const tiles = [...(grid.current?.querySelectorAll<HTMLElement>('[data-pin-tile]') ?? [])];
    let best = -1;
    let bestD = Infinity;
    tiles.forEach((t, i) => {
      const r = layoutRect(t);
      const d = Math.hypot(point.x - (r.left + r.width / 2), point.y - (r.top + r.height / 2));
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    });
    return best;
  }, []);
  const dragging = useRef<string | null>(null);
  const begin = usePointerDrag<number>({
    arranging: draft !== null,
    over,
    onOver: (index) => {
      const id = dragging.current;
      if (id === null || index === null || index < 0) return;
      setDraft((d) => (d ? moveId(d, id, index) : d));
    },
    onDrop: () => {
      dragging.current = null;
    },
  });

  const narrow = look === 'narrow' && !small;
  const places = narrow ? Math.max(2, Math.ceil(shown.length / 2) * 2) : PINS_MAX;
  const empty = Math.max(0, places - shown.length);
  return (
    <DashPanel
      id="pinned"
      title="Pinned"
      count={loading ? null : `${pins.length} of ${PINS_MAX}`}
      busy={loading}
      editBar={editBar}
      bodyClassName="@container"
      className={className}
      aside={
        pins.length > 1 ? (
          reordering ? (
            <>
              <Button variant="ghost" size="sm" onClick={() => setDraft(null)}>
                Cancel
              </Button>
              <Button size="sm" onClick={done}>
                Done
              </Button>
            </>
          ) : (
            <Button variant="ghost" size="sm" onClick={() => setDraft(pins.map((p) => p.id))}>
              Reorder
            </Button>
          )
        ) : null
      }
    >
      <span className="sr-only" role="status">
        {announce}
      </span>
      {failed ? (
        <div className="p-2">
          <HomeFailed message="Couldn’t load your pins." onRetry={onRetry} />
        </div>
      ) : !loading && pins.length === 0 ? (
        <div
          className={`flex flex-1 flex-col ${small || look !== 'row' ? 'min-h-48' : 'min-h-72'}`}
        >
          <DashEmpty
            kind="pinned"
            title="Keep your go-tos close"
            action={
              suggest
                ? {
                    label: `Pin ${quoted(suggest.title || 'Untitled')}`,
                    onSelect: () => store.pin(suggest),
                  }
                : null
            }
          >
            Pin up to six from any item’s ⋯ menu, or with the pin on a card in Recent.
          </DashEmpty>
        </div>
      ) : (
        <ul
          ref={grid}
          aria-label={reordering ? 'Pinned, reordering' : 'Pinned'}
          className={`grid flex-1 ${small ? 'content-start grid-cols-3 gap-2' : `${GRID[look]} gap-3`} p-2`}
          onKeyDown={(e) => {
            if (e.key === 'Escape' && reordering) setDraft(null);
          }}
        >
          {loading
            ? Array.from({ length: narrow ? 4 : PINS_MAX }, (_, i) => (
                <li
                  key={i}
                  aria-hidden
                  className={`${small ? 'h-24' : 'h-36'} rounded-2xl ${SKELETON}`}
                />
              ))
            : null}
          {loading
            ? null
            : shown.map((item, i) => (
                <PinTile
                  key={item.id}
                  item={item}
                  live={liveOf(item.id)}
                  small={small}
                  reordering={reordering}
                  draggable={draggable}
                  first={i === 0}
                  last={i === shown.length - 1}
                  onStep={(by) => step(item, by)}
                  onGrab={(e, el) => {
                    dragging.current = item.id;
                    begin(startDrag, e, el);
                  }}
                />
              ))}
          {loading
            ? null
            : Array.from({ length: empty }, (_, i) => (
                <li
                  key={`empty-${i}`}
                  className={`flex ${small ? 'min-h-24 text-[10.5px]' : 'min-h-36 text-[12px]'} flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed border-slate-200 px-2 text-center font-medium leading-4 dark:border-slate-700 ${MUTED}`}
                >
                  <PinIcon size={small ? 14 : 16} />
                  Pin from any item’s menu
                </li>
              ))}
        </ul>
      )}
    </DashPanel>
  );
}

function PinTile({
  item,
  live,
  small,
  reordering,
  draggable,
  first,
  last,
  onStep,
  onGrab,
}: {
  item: ShownItem;
  live: LiveInfo | null;
  small: boolean;
  reordering: boolean;
  draggable: boolean;
  first: boolean;
  last: boolean;
  onStep: (by: -1 | 1) => void;
  onGrab: (e: React.PointerEvent, el: HTMLElement) => void;
}) {
  const handle = useHomeItem(item);
  const { Link, bits, title } = handle;
  const store = usePins();
  const now = useNow();
  const tile = useRef<HTMLLIElement>(null);
  // The file card's marks, less Pinned (every tile here is), two then "+N".
  const facts = useFileFacts(item);
  const line = facts.line;
  const marks = facts.marks.filter((mark) => mark.key !== 'pinned');
  const shownMarks = marks.slice(0, 2);
  const moreMarks = marks.length - shownMarks.length;
  return (
    <li
      ref={tile}
      data-flip={item.id}
      data-pin-tile={item.id}
      data-item-card={item.id}
      className="group relative min-w-0"
      onContextMenu={reordering ? undefined : handle.menu.onContextMenu}
      {...(reordering ? {} : handle.drag)}
    >
      <DogEar
        attrs={{ 'data-pin-sheet': '' }}
        app={item.app}
        size={small ? 'mini' : 'compact'}
        selected={reordering || handle.menu.open}
        opener={(paper) =>
          reordering ? (
            <span className={DOG_EAR_OPEN}>{paper}</span>
          ) : (
            <Link href={bits.href} aria-label={title} className={DOG_EAR_OPEN} data-prism-open="">
              {paper}
            </Link>
          )
        }
        paper={<FilePaper item={item} size={small ? 'mini' : 'compact'} />}
        over={line && !small ? <PreviewFaces line={line} small /> : null}
        pocket={
          <>
            <div className="flex min-w-0 items-center gap-1.5">
              {/* A phone's mini tile has no coin row: its app's glyph leads its name, as the old tiles did. */}
              {small ? (
                <span data-pin-app="" className="flex shrink-0">
                  <ItemMark item={item} size={12} />
                </span>
              ) : null}
              {line?.changed ? <ChangedDot /> : null}
              <HomeItemName
                handle={handle}
                item={item}
                className={`font-extrabold tracking-[-0.02em] text-[#17153a] dark:text-slate-100 ${small ? 'text-[11.5px] leading-4' : 'text-[13.5px] leading-[18px]'}`}
              />
            </div>
            {small || !line ? null : <FileLineText line={line} className="text-xs leading-4" />}
            {small ? null : (
              <div className="pointer-events-auto mt-auto flex min-w-0 items-center gap-1 pt-1.5">
                <AppCoin item={item} />
                {shownMarks.map((mark) => (
                  <MarkCoin key={mark.key} mark={mark} />
                ))}
                {moreMarks > 0 ? (
                  <span className="ml-0.5 text-xs font-semibold text-slate-600 dark:text-slate-300">{`+${moreMarks}`}</span>
                ) : null}
              </div>
            )}
          </>
        }
      />
      {live && now ? (
        <span className="pointer-events-none absolute left-3 top-3 z-30">
          <LiveMark live={live} now={now} />
        </span>
      ) : null}
      {reordering ? (
        <div className="absolute inset-x-2.5 top-2.5 z-30 flex items-center justify-between">
          {draggable ? (
            <Tooltip label={`Drag ${title}`}>
              <button
                type="button"
                aria-label={`Drag ${title}`}
                onPointerDown={(e) => tile.current && onGrab(e, tile.current)}
                className={`${TILE_ICON_BUTTON} cursor-grab touch-none active:cursor-grabbing`}
              >
                <GripIcon size={14} />
              </button>
            </Tooltip>
          ) : (
            <span />
          )}
          <span className="flex gap-1">
            <Tooltip label={`Move ${title} Earlier`}>
              <button
                type="button"
                aria-label={`Move ${title} Earlier`}
                disabled={first}
                onClick={() => onStep(-1)}
                className={TILE_ICON_BUTTON}
              >
                <MoveLeftIcon size={13} />
              </button>
            </Tooltip>
            <Tooltip label={`Move ${title} Later`}>
              <button
                type="button"
                aria-label={`Move ${title} Later`}
                disabled={last}
                onClick={() => onStep(1)}
                className={TILE_ICON_BUTTON}
              >
                <MoveRightIcon size={13} />
              </button>
            </Tooltip>
          </span>
        </div>
      ) : (
        <span className="absolute right-2.5 top-2.5 z-30 flex gap-1 [@media(hover:hover)_and_(pointer:fine)]:opacity-0 [@media(hover:hover)_and_(pointer:fine)]:group-hover:opacity-100 [@media(hover:hover)_and_(pointer:fine)]:group-focus-within:opacity-100">
          <HomeItemMenu handle={handle} item={item} reveal={false} className="!size-7" />
          <Tooltip label={`Unpin ${title}`}>
            <button
              type="button"
              aria-label={`Unpin ${title}`}
              data-unpin=""
              onClick={() => store.unpin(item)}
              className={TILE_ICON_BUTTON}
            >
              <CloseSmallIcon size={12} />
            </button>
          </Tooltip>
        </span>
      )}
    </li>
  );
}
