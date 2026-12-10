'use client';

import {
  createContext,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
} from 'react';
import { createPortal } from 'react-dom';
import {
  DARK_CANVAS_BACKGROUND_COLOR,
  DEFAULT_BACKGROUND_COLOR,
} from '@liveworkspace/model-core/canvas-colors';
import { initialsOf } from '@liveworkspace/model-core/names';
import type { Reveal, RevealBox, RevealItem, RevealStore } from '../../lib/changeset-reveals';
import { useViewportStoreIfAny } from '../../hooks/canvas/useViewportStore';
import { useStoreSlice } from '../../hooks/ui/useStoreSlice';
import type { View, ViewportStore } from '../../lib/viewport-store';
import { useCanvasZoom } from './CanvasZoomContext';
import { drawnCursorIds, subscribeDrawnCursors } from '../../lib/drawn-cursors';

// The marks a change draws where it landed, in its author's colour, one overlay for both authors
// (liveworkspace/docs/specs/011-workbench/peer-activity.md). Canvas space, above the elements and below the selection
// chrome, mounted by each editor's CanvasElementsLayer through its components/canvas/ChangesetRevealOverlay.tsx.
//
// - The workbench's `reveal` (each product's workbench-embeds.md): 2 px, 4 px outside each element, over a 1 px halo
//   in the canvas surface colour so it reads against any fill (WCAG 1.4.11), fading in and out over
//   CHANGESET_REVEAL_MS.
// - A person's edit, or an agent's changeset, which shows the same way: a 1.5 px ring under half opacity that pulses
//   once; an added element also fades in and carries a name tag unless the author's cursor, drawn here, names them;
//   a removed one leaves a faint dashed ghost of where it was. A mark out of view puts a chip on the edge
//   of the canvas pointing towards it, which pans there.
//
// It reads the store with useSyncExternalStore, so a reveal renders this overlay and nothing else. Marks are
// supplementary (the change itself is on the canvas), so hidden from assistive technology; the chip is a button.

export const ChangesetRevealContext = createContext<RevealStore | null>(null);
/** Brings the named elements of a tab into view (the editor's revealInView), for the off-screen chip. */
export const RevealShowContext = createContext<
  ((tabId: string, ids: readonly string[]) => void) | null
>(null);

const OUTSET = 4;
const NAME_TAG_OFFSET = 4;
const CHIP_PX = 20;
const CHIP_INSET = 12;
const NONE: readonly Reveal[] = [];
const noStore = { subscribe: () => () => {}, getSnapshot: () => NONE };

type Boxed = { id: string };

export type ChangesetRevealOverlayProps<E extends Boxed> = {
  elements: readonly E[];
  tabId: string;
  // The editor's own bounds of an element (its elementBounds), in canvas space.
  boundsOf: (el: E, elements: E[]) => RevealBox;
  // The canvas surface, for the agent outline's halo.
  dark?: boolean;
};

// The CSS that fades in what a peer added, by the element's own node (each canvas renders `data-element-id`). Opacity
// only; the mark's key carries its start, so a new cycle restarts it.
function fadeInRule(ids: readonly string[]): string {
  if (ids.length === 0) return '';
  const esc = typeof CSS !== 'undefined' && CSS.escape ? CSS.escape : (s: string) => s;
  const selector = ids.map((id) => `[data-element-id="${esc(id)}"]`).join(',');
  return `@media not (prefers-reduced-motion: reduce){:root:not(.reduce-motion) :is(${selector}){animation:peer-reveal-in 450ms ease-out both}}`;
}

export function ChangesetRevealOverlay<E extends Boxed>({
  elements,
  tabId,
  boundsOf,
  dark = false,
}: ChangesetRevealOverlayProps<E>) {
  const store = useContext(ChangesetRevealContext) ?? noStore;
  const reveals = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  // Whose cursors are drawn here: their pill names them, so what they added carries no tag (peer-activity.md "One
  // name per person"). An agent has no cursor, so its tag always shows.
  const cursors = useSyncExternalStore(subscribeDrawnCursors, drawnCursorIds, drawnCursorIds);
  const zoom = useCanvasZoom();
  const viewport = useViewportStoreIfAny();
  const onTab = reveals.filter((r) => r.tabId === tabId);
  if (onTab.length === 0) return null;
  const halo = dark ? DARK_CANVAS_BACKGROUND_COLOR : DEFAULT_BACKGROUND_COLOR;
  const all = elements as E[];
  const byId = new Map(all.map((el) => [el.id, el] as const));
  const boxOf = (item: RevealItem): RevealBox | null => {
    const el = byId.get(item.id);
    if (el) return boundsOf(el, all);
    return item.kind === 'removed' && item.box ? item.box : null;
  };
  const added: string[] = [];
  const peerBoxes: { reveal: Reveal; box: RevealBox }[] = [];
  const marks = onTab.flatMap((reveal) =>
    reveal.items.flatMap((item) => {
      const box = boxOf(item);
      // An element gone with no ghost has nothing left to outline.
      if (!box) return [];
      const key = `${reveal.id}:${item.id}:${item.at}`;
      const frame: CSSProperties = {
        left: box.x - OUTSET,
        top: box.y - OUTSET,
        width: box.width + OUTSET * 2,
        height: box.height + OUTSET * 2,
      };
      if (reveal.source === 'agent') {
        return [
          <div
            key={key}
            data-reveal-id={item.id}
            className="changeset-reveal absolute rounded-md"
            style={{
              ...frame,
              border: `2px solid ${reveal.color}`,
              boxShadow: `0 0 0 1px ${halo}, inset 0 0 0 1px ${halo}`,
            }}
          />,
        ];
      }
      peerBoxes.push({ reveal, box });
      if (item.kind === 'added' && byId.has(item.id)) added.push(item.id);
      return [
        <div
          key={key}
          data-reveal-id={item.id}
          data-reveal-kind={item.kind}
          className={`absolute rounded-md ${item.kind === 'removed' ? 'peer-reveal-ghost' : 'peer-reveal-ring'}`}
          style={{
            ...frame,
            border: `1.5px ${item.kind === 'removed' ? 'dashed' : 'solid'} ${reveal.color}`,
          }}
        >
          {item.kind === 'added' &&
          reveal.name &&
          !(reveal.presenceId && cursors.has(reveal.presenceId)) ? (
            // Counter-scaled so it keeps its screen size at any zoom, as a cursor's pill does.
            <span
              className="peer-reveal-tag absolute left-0 whitespace-nowrap rounded px-1.5 py-0.5 text-[10px] font-semibold leading-none text-white"
              style={{
                bottom: `calc(100% + ${NAME_TAG_OFFSET}px)`,
                background: reveal.color,
                transform: `scale(${1 / zoom})`,
                transformOrigin: 'bottom left',
              }}
            >
              {reveal.name}
            </span>
          ) : null}
        </div>,
      ];
    }),
  );
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0" data-changeset-reveal>
      {added.length > 0 ? <style>{fadeInRule(added)}</style> : null}
      {marks}
      {peerBoxes.length > 0 && viewport ? (
        <OffscreenRevealChips marks={peerBoxes} viewport={viewport} />
      ) : null}
    </div>
  );
}

const wholeView = (v: View) => v;

type Chip = {
  id: string;
  tabId: string;
  ids: string[];
  name: string;
  color: string;
  x: number;
  y: number;
};

// One chip per reveal whose marks are all out of view, on the canvas's edge where the line from its centre to the
// marks leaves it. Mounted only while a person's reveal is up, so a pan renders it then and never otherwise.
function OffscreenRevealChips({
  marks,
  viewport,
}: {
  marks: { reveal: Reveal; box: RevealBox }[];
  viewport: ViewportStore;
}) {
  const view = useStoreSlice(viewport, wholeView);
  const show = useContext(RevealShowContext);
  const anchor = useRef<HTMLDivElement>(null);
  const [chips, setChips] = useState<Chip[]>([]);
  useLayoutEffect(() => {
    const node = anchor.current;
    const surface = node?.closest('main') ?? null;
    if (!node) return;
    const origin = node.getBoundingClientRect();
    const bounds = surface
      ? surface.getBoundingClientRect()
      : { left: 0, top: 0, right: window.innerWidth, bottom: window.innerHeight };
    const toScreen = (x: number, y: number) => ({
      x: origin.left + x * view.zoom,
      y: origin.top + y * view.zoom,
    });
    const grouped = new Map<
      string,
      { reveal: Reveal; x0: number; y0: number; x1: number; y1: number }
    >();
    for (const { reveal, box } of marks) {
      const a = toScreen(box.x, box.y);
      const b = toScreen(box.x + box.width, box.y + box.height);
      const g = grouped.get(reveal.id);
      if (g) {
        g.x0 = Math.min(g.x0, a.x);
        g.y0 = Math.min(g.y0, a.y);
        g.x1 = Math.max(g.x1, b.x);
        g.y1 = Math.max(g.y1, b.y);
      } else grouped.set(reveal.id, { reveal, x0: a.x, y0: a.y, x1: b.x, y1: b.y });
    }
    const next: Chip[] = [];
    for (const g of grouped.values()) {
      const inView =
        g.x1 > bounds.left && g.x0 < bounds.right && g.y1 > bounds.top && g.y0 < bounds.bottom;
      if (inView) continue;
      const at = edgePoint(
        { left: bounds.left, top: bounds.top, right: bounds.right, bottom: bounds.bottom },
        { x: (g.x0 + g.x1) / 2, y: (g.y0 + g.y1) / 2 },
        CHIP_INSET + CHIP_PX / 2,
      );
      next.push({
        id: g.reveal.id,
        tabId: g.reveal.tabId,
        ids: g.reveal.ids,
        name: g.reveal.name ?? '',
        color: g.reveal.color,
        x: at.x,
        y: at.y,
      });
    }
    setChips((prev) => (sameChips(prev, next) ? prev : next));
  }, [marks, view]);
  return (
    <>
      <div ref={anchor} aria-hidden className="pointer-events-none absolute left-0 top-0 size-0" />
      {chips.length > 0 && typeof document !== 'undefined'
        ? createPortal(
            chips.map((chip) => (
              <button
                key={chip.id}
                type="button"
                aria-label={`Show ${chip.name}'s change`}
                onClick={() => show?.(chip.tabId, chip.ids)}
                className="peer-reveal-tag pointer-events-auto fixed z-40 flex cursor-pointer items-center justify-center rounded-full border-2 border-white text-[9px] font-semibold text-white shadow-md outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:border-slate-900"
                style={{
                  left: chip.x - CHIP_PX / 2,
                  top: chip.y - CHIP_PX / 2,
                  width: CHIP_PX,
                  height: CHIP_PX,
                  background: chip.color,
                }}
              >
                <span className="text-optical-centre">{initialsOf(chip.name)}</span>
              </button>
            )),
            document.body,
          )
        : null}
    </>
  );
}

const sameChips = (a: Chip[], b: Chip[]) =>
  a.length === b.length &&
  a.every((c, i) => c.id === b[i]!.id && c.x === b[i]!.x && c.y === b[i]!.y && c.ids === b[i]!.ids);

/**
 * Where the line from the middle of `rect` towards `target` leaves it, pulled in by `inset` on every side, so a chip
 * there sits inside the canvas on the side facing the change.
 */
export function edgePoint(
  rect: { left: number; top: number; right: number; bottom: number },
  target: { x: number; y: number },
  inset: number,
): { x: number; y: number } {
  const cx = (rect.left + rect.right) / 2;
  const cy = (rect.top + rect.bottom) / 2;
  const hw = Math.max(0, (rect.right - rect.left) / 2 - inset);
  const hh = Math.max(0, (rect.bottom - rect.top) / 2 - inset);
  const dx = target.x - cx;
  const dy = target.y - cy;
  if (dx === 0 && dy === 0) return { x: cx, y: cy };
  const scale = Math.min(
    dx === 0 ? Infinity : hw / Math.abs(dx),
    dy === 0 ? Infinity : hh / Math.abs(dy),
  );
  return { x: cx + dx * scale, y: cy + dy * scale };
}
