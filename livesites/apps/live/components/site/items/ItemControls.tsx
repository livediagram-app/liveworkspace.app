'use client';
// A selected item's controls on the frame (docs/specs/004-interface-design/site-editor.md "Items in a section"): a
// quiet dashed outline round the item while a part of it is selected, the item toolbar over its top-left corner (a
// grip to drag it to another place, its name and place, Move Earlier, Move Later, Duplicate and Remove), and a +
// handle before and after it on the edges the items run along. All drawn at screen size whatever the zoom, read from
// the frame's own drawing, and an Editor's alone.
import { useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState } from 'react';
import {
  lucideArrowDown,
  lucideArrowLeft,
  lucideArrowRight,
  lucideArrowUp,
  lucideCopy,
  lucideGripVertical,
  lucidePlus,
  lucideTrash2,
} from '@liveworkspace/icons/lucide';
import { HoverCard, lucideGlyph } from '@livesites/ui';
import {
  TOOLBAR_CARD,
  TOOLBAR_DIVIDER,
} from '@liveworkspace/workbench/components/chrome/toolbar-surface';
import { rowDropIndex } from '@liveworkspace/workbench/hooks/ui/useRowReorderDrag';
import { isDragTravel } from '@liveworkspace/workbench/lib/press-gestures';
import type { Breakpoint } from '@livesites/design/site';
import { kindLabel, sectionVariant } from '@livesites/templates/site';
import { ToolButton } from '../site-ui';
import { useSite } from '../useSite';
import { useSiteEditor } from '../site-editor-store';
import { onlyOne, selectedItem } from './selected-item';
import { titleNoun, useItemActions } from './useItemActions';
import {
  caretBox,
  dropSlot,
  flowOf,
  handlePoints,
  toolbarPoint,
  type Box,
  type Flow,
} from './item-geometry';
import { PAGE_LEAVES } from '../toolbar-place';
import { FRAME_MOVED } from '../canvas-motion';

const Grip = lucideGlyph(lucideGripVertical, 16);
const Left = lucideGlyph(lucideArrowLeft, 16);
const Right = lucideGlyph(lucideArrowRight, 16);
const Up = lucideGlyph(lucideArrowUp, 16);
const Down = lucideGlyph(lucideArrowDown, 16);
const Dup = lucideGlyph(lucideCopy, 16);
const Bin = lucideGlyph(lucideTrash2, 16);
const Plus = lucideGlyph(lucidePlus, 14);

const SELECTION = '#0891b2';
/** A + handle's radius, at screen size. */
const HANDLE_R = 11;

/** `content` is the page's leaves outside the item, which its toolbar keeps off. */
type Geom = { item: Box; boxes: Box[]; flow: Flow; frameWidth: number; content: Box[] };
type Drag = { from: number; slot: { index: number; side: 'before' | 'after' } | null };

/** The frame's host and the scale it is drawn at. */
function frameOf(pageId: string, frame: Breakpoint) {
  const host = document.querySelector<HTMLElement>(
    `[data-site-page="${CSS.escape(pageId)}"] [data-site-frame="${frame}"]`,
  );
  const root = host?.shadowRoot;
  if (!host || !root) return null;
  const h = host.getBoundingClientRect();
  const scale = h.width / host.offsetWidth || 1;
  const toFrame = (r: DOMRect): Box => ({
    top: (r.top - h.top) / scale,
    left: (r.left - h.left) / scale,
    width: r.width / scale,
    height: r.height / scale,
  });
  return { host, root, toFrame, scale };
}

function measure(pageId: string, frame: Breakpoint, itemId: string, ids: string[]): Geom | null {
  const f = frameOf(pageId, frame);
  if (!f) return null;
  const boxOf = (id: string) => {
    const el = f.root.querySelector(`[data-node="${CSS.escape(id)}"]`);
    return el ? f.toFrame(el.getBoundingClientRect()) : null;
  };
  const boxes = ids.map((id) => boxOf(id) ?? { top: 0, left: 0, width: 0, height: 0 });
  const at = ids.indexOf(itemId);
  const item = boxes[at];
  if (!item || !item.width || !item.height) return null;
  const shown = (b: Box | undefined) => (b && b.width && b.height ? b : null);
  const neighbour = shown(boxes[at + 1]) ?? shown(boxes[at - 1]);
  // With no neighbour drawn, the way its parent lays things out.
  const el = f.root.querySelector(`[data-node="${CSS.escape(itemId)}"]`);
  const parent = el?.parentElement ? getComputedStyle(el.parentElement) : null;
  const fallback: Flow =
    parent && (parent.display.includes('grid') || parent.flexDirection.startsWith('row'))
      ? 'row'
      : 'column';
  const content: Box[] = [];
  for (const leaf of f.root.querySelectorAll(PAGE_LEAVES)) {
    if (el?.contains(leaf) || leaf.contains(el ?? null)) continue;
    const r = leaf.getBoundingClientRect();
    if (r.width && r.height) content.push(f.toFrame(r));
  }
  return {
    item,
    boxes,
    flow: flowOf(item, neighbour, fallback),
    frameWidth: f.host.offsetWidth,
    content,
  };
}

const same = (a: Geom | null, b: Geom | null) => JSON.stringify(a) === JSON.stringify(b);

export function ItemControls({
  pageId,
  frame,
  zoom,
}: {
  pageId: string;
  frame: Breakpoint;
  zoom: number;
}) {
  const { site, canEdit } = useSite();
  const selection = useSiteEditor((s) => s.selection);
  const editing = useSiteEditor((s) => s.editing);
  const actions = useItemActions();
  const item = useMemo(() => selectedItem(site, selection), [site, selection]);
  const [geom, setGeom] = useState<Geom | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const bar = useRef<HTMLDivElement>(null);
  const [tick, bump] = useReducer((n: number) => n + 1, 0);

  // Measured after the frame has drawn this render's sections (its layout effect runs first: it is the earlier
  // sibling), again when the window or the frame changes size (fonts landing, pictures loading).
  useEffect(() => {
    window.addEventListener('resize', bump);
    // An entrance or a hover finished moving what it measured (canvas-motion.ts).
    window.addEventListener(FRAME_MOVED, bump);
    const host = document.querySelector(
      `[data-site-page="${CSS.escape(pageId)}"] [data-site-frame="${frame}"]`,
    );
    const ro = host && typeof ResizeObserver !== 'undefined' ? new ResizeObserver(bump) : null;
    if (host) ro?.observe(host);
    return () => {
      window.removeEventListener('resize', bump);
      window.removeEventListener(FRAME_MOVED, bump);
      ro?.disconnect();
    };
  }, [pageId, frame]);
  useLayoutEffect(() => {
    const next = item && !editing ? measure(pageId, frame, item.id, item.ids) : null;
    // oxlint-disable-next-line react/set-state-in-effect -- the item's box is measured off the frame's DOM after layout
    setGeom((was) => (same(next, was) ? was : next));
  }, [site, item, editing, pageId, frame, zoom, tick]);
  // The toolbar's place, once its size is known.
  useLayoutEffect(() => {
    const el = bar.current;
    if (!el || !geom) return;
    // Drawn at screen size: in frame px it is its own size over the zoom.
    const size = { width: el.offsetWidth / zoom, height: el.offsetHeight / zoom };
    // A toolbar wider than its item (a line of words, a button) reaches over the + before it: it sits clear above it.
    const before = handlePoints(geom.item, geom.flow, 28 / zoom).before;
    const over = geom.flow === 'column' && geom.item.left + size.width > before.x - HANDLE_R / zoom;
    const gap = over
      ? Math.max(8 / zoom, geom.item.top - before.y + (HANDLE_R + 4) / zoom)
      : 8 / zoom;
    const at = toolbarPoint(geom.item, size, gap, geom.frameWidth, 0, geom.content);
    el.style.top = `${at.top}px`;
    el.style.left = `${at.left}px`;
  });

  if (!site || !canEdit || !item || editing || !geom) return null;
  const { section, group, index, limits, noun } = item;
  // A list of exactly one has nothing to add, move or remove: no toolbar of greyed buttons, no handles.
  if (onlyOne(limits)) return null;
  const count = item.ids.length;
  const one = titleNoun(noun[0]);
  const full = count >= limits.max;
  const fewest = count <= limits.min;
  const row = geom.flow === 'row';
  const handles = handlePoints(geom.item, geom.flow, 28 / zoom);
  const screen = 1 / zoom;
  const layout = sectionVariant(section.variant)?.label ?? kindLabel(section.kind);
  const fullWhy = `${layout} shows ${limits.max} ${limits.max === 1 ? noun[0] : noun[1]} at most.`;

  const beginDrag = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    const grip = e.currentTarget;
    const origin = { x: e.clientX, y: e.clientY };
    let moving = false;
    let slot: Drag['slot'] = null;
    grip.setPointerCapture(e.pointerId);
    const toFrame = (x: number, y: number) => {
      const f = frameOf(pageId, frame);
      if (!f) return null;
      const h = f.host.getBoundingClientRect();
      return { x: (x - h.left) / f.scale, y: (y - h.top) / f.scale };
    };
    const onMove = (ev: PointerEvent) => {
      if (!moving && !isDragTravel(ev.clientX - origin.x, ev.clientY - origin.y)) return;
      moving = true;
      const p = toFrame(ev.clientX, ev.clientY);
      const live = measure(pageId, frame, item.id, item.ids);
      slot = p && live ? dropSlot(live.boxes, p, live.flow) : null;
      setDrag({ from: index, slot });
    };
    const end = (ev: PointerEvent) => {
      grip.removeEventListener('pointermove', onMove);
      grip.removeEventListener('pointerup', end);
      grip.removeEventListener('pointercancel', end);
      window.removeEventListener('keydown', onKey, true);
      if (grip.hasPointerCapture(ev.pointerId)) grip.releasePointerCapture(ev.pointerId);
      setDrag(null);
      if (!moving || !slot || ev.type === 'pointercancel') return;
      const to = rowDropIndex(index, slot, count);
      if (to !== null) actions.move(section.id, item.id, to);
    };
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key !== 'Escape') return;
      ev.preventDefault();
      ev.stopImmediatePropagation();
      moving = false;
      slot = null;
      setDrag(null);
    };
    grip.addEventListener('pointermove', onMove);
    grip.addEventListener('pointerup', end);
    grip.addEventListener('pointercancel', end);
    window.addEventListener('keydown', onKey, true);
  };

  const caret =
    drag?.slot && geom.boxes[drag.slot.index]
      ? caretBox(geom.boxes[drag.slot.index]!, drag.slot.side, geom.flow, 3 * screen)
      : null;
  const handle = (where: 'before' | 'after') => {
    const p = handles[where];
    const label = `Add ${one} ${where === 'before' ? 'Before' : 'After'}`;
    return (
      <div
        key={where}
        className="absolute z-10"
        style={{
          top: p.y,
          left: p.x,
          transform: `translate(-50%, -50%) scale(${screen})`,
        }}
      >
        <HoverCard
          title={label}
          description={`A new ${noun[0]} ${where} this one, built like it, with words to replace.`}
        >
          <button
            type="button"
            aria-label={label}
            data-item-add={where}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() =>
              actions.add(section.id, group, where === 'before' ? index : index + 1, item.scope)
            }
            className="relative touch-target flex size-[22px] cursor-pointer items-center justify-center rounded-full border border-cyan-600 bg-white text-cyan-700 shadow-sm outline-none transition-[background-color,color,box-shadow] duration-micro hover:bg-cyan-600 hover:text-white focus-visible:ring-2 focus-visible:ring-cyan-500 focus-visible:ring-offset-1 dark:border-cyan-400 dark:bg-slate-900 dark:text-cyan-300 dark:hover:bg-cyan-500 dark:hover:text-slate-950"
          >
            <Plus />
          </button>
        </HoverCard>
      </div>
    );
  };

  return (
    <>
      {item.whole ? null : (
        <div
          aria-hidden
          data-item-outline=""
          className="pointer-events-none absolute"
          style={{
            top: geom.item.top,
            left: geom.item.left,
            width: geom.item.width,
            height: geom.item.height,
            outline: `${1.5 * screen}px dashed ${SELECTION}`,
            outlineOffset: 4 * screen,
          }}
        />
      )}
      {caret ? (
        <div
          aria-hidden
          data-item-caret=""
          className="pointer-events-none absolute z-10 rounded-full bg-cyan-600 dark:bg-cyan-400"
          style={{ top: caret.top, left: caret.left, width: caret.width, height: caret.height }}
        />
      ) : null}
      {full || drag ? null : [handle('before'), handle('after')]}
      <div
        ref={bar}
        data-item-toolbar=""
        data-toolbar-obstacle=""
        className="absolute left-0 top-0 z-10 origin-top-left"
        style={{ transform: `scale(${screen})` }}
        onPointerDown={(e) => e.stopPropagation()}
      >
        <div role="toolbar" aria-label={one} className={TOOLBAR_CARD}>
          <HoverCard
            title="Drag to Reorder"
            description={`Drag the ${noun[0]} to another place among the ${noun[1]}.`}
          >
            <button
              type="button"
              aria-label="Drag to Reorder"
              data-item-grip=""
              disabled={count < 2}
              onPointerDown={beginDrag}
              className="relative touch-target-packed flex h-9 w-6 cursor-grab touch-none items-center justify-center rounded-lg text-slate-400 transition-colors duration-micro hover:bg-slate-100 hover:text-slate-700 active:cursor-grabbing disabled:cursor-not-allowed disabled:opacity-40 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            >
              <Grip />
            </button>
          </HoverCard>
          <HoverCard
            title={`Select ${one}`}
            description={`Select the whole ${noun[0]}, to style it or press Delete to remove it.`}
          >
            <button
              type="button"
              data-item-name=""
              aria-pressed={item.whole}
              onClick={() => actions.select(section.id, item.id)}
              className={`flex h-9 cursor-pointer items-center whitespace-nowrap rounded-lg px-2 text-[13px] font-semibold tabular-nums transition-colors duration-micro ${
                item.whole
                  ? 'bg-cyan-50 text-cyan-800 dark:bg-cyan-500/15 dark:text-cyan-200'
                  : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
              }`}
            >
              <span className="text-optical-line">
                {one} {index + 1}
                <span className="font-normal text-slate-500 dark:text-slate-400"> of {count}</span>
              </span>
            </button>
          </HoverCard>
          <span className={TOOLBAR_DIVIDER} aria-hidden />
          <ToolButton
            label="Move Earlier"
            description={`Move the ${noun[0]} before the one ${row ? 'to its left' : 'above it'}.`}
            icon={row ? <Left /> : <Up />}
            disabled={index <= 0}
            onClick={() => actions.move(section.id, item.id, index - 1)}
          />
          <ToolButton
            label="Move Later"
            description={`Move the ${noun[0]} after the one ${row ? 'to its right' : 'below it'}.`}
            icon={row ? <Right /> : <Down />}
            disabled={index >= count - 1}
            onClick={() => actions.move(section.id, item.id, index + 1)}
          />
          <ToolButton
            label="Duplicate"
            description={full ? fullWhy : `Add a copy of the ${noun[0]} after it.`}
            icon={<Dup />}
            disabled={full}
            onClick={() => actions.duplicate(section.id, item.id, group)}
          />
          <span className={TOOLBAR_DIVIDER} aria-hidden />
          <ToolButton
            label="Remove"
            description={
              fewest
                ? `${layout} keeps ${limits.min} ${limits.min === 1 ? noun[0] : noun[1]} at least.`
                : `Take the ${noun[0]} off the section. Undo brings it back.`
            }
            icon={<Bin />}
            disabled={fewest}
            onClick={() => actions.remove(section.id, item.id, group)}
          />
        </div>
      </div>
    </>
  );
}
