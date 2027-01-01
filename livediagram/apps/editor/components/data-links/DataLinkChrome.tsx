'use client';

// A linked shape's parts on the canvas (docs/specs/009-elements/data-links.md "How it is drawn", "The row card"): the
// label line inside its bottom edge, the badge pill on its corner, and the row card while it is the one shape
// selected. Live overlays: an export draws from the document and never shows them.
import { swallowTapClick } from '@liveworkspace/workbench/lib/tap-click';
import { useEffect, useRef, useState } from 'react';
import type { ShapeElement } from '@livediagram/document';
import { HoverCard } from '@livediagram/ui';
import {
  useCanvasZoom,
  useCanvasZoomSelector,
} from '@liveworkspace/workbench/components/canvas/CanvasZoomContext';
import { useOptionalSelectionStore } from '@liveworkspace/workbench/hooks/canvas/useSelectionStore';
import { useStoreSlice } from '@liveworkspace/workbench/hooks/ui/useStoreSlice';
import { EMPTY_SELECTION, type SelectionStore } from '@liveworkspace/workbench/lib/selection-store';
import { ADORNMENT_MIN_ZOOM } from '@/components/canvas/element-badges';
import { seenWithLook, dotOf, type DataLinkView } from './data-link-view';
import { useDataLinkMeta, useDataLinkView } from './data-link-store';
import { DataLinkCardFloat } from './DataLinkCard';

// The px a shape needs for the label line (blueprint "Constants").
export const DATA_LABEL_MIN_HEIGHT = 48;
// The band the label line takes at the foot of the shape: the name is laid out above it, so the label reads under
// the name and clear of the badge's overhang on the corner (the approved design).
export const DATA_LABEL_ROOM = 24;

/** The element as this reader sees it: the matched rule's look over its stored colours. */
export function useDataLinkSeen<E extends { id: string; type: string; dataLink?: unknown }>(
  el: E,
): E {
  const view = useDataLinkView(el.dataLink ? el.id : null);
  return seenWithLook(el as never, view) as E;
}

/** Whether the label line shows, so the shape lays its name out above it (BoxedElementView). */
export function useDataLabelShown(element: {
  id: string;
  height: number;
  dataLink?: unknown;
}): boolean {
  const view = useDataLinkView(element.dataLink ? element.id : null);
  // Every boxed element asks this, so it follows the zoom through a selector that renders the shape only when the
  // answer flips at ADORNMENT_MIN_ZOOM: reading the zoom itself rendered every element view on every zoom step
  // (docs/specs/008-canvas/canvas-performance.md "A pan or zoom moves the canvas, not its elements").
  const adorned = useCanvasZoomSelector(element.dataLink ? isAdorned : never);
  return labelShows(view, element.height, adorned);
}

const isAdorned = (zoom: number): boolean => zoom >= ADORNMENT_MIN_ZOOM;
const never = (): boolean => false;

function dataLabelShows(view: DataLinkView | undefined, height: number, zoom: number): boolean {
  return labelShows(view, height, isAdorned(zoom));
}

function labelShows(view: DataLinkView | undefined, height: number, adorned: boolean): boolean {
  if (view?.state !== 'live' || !adorned || height < DATA_LABEL_MIN_HEIGHT) return false;
  return !!view.eval.label?.trim();
}

const NO_SELECTION: Pick<SelectionStore, 'get' | 'subscribe'> = {
  get: () => EMPTY_SELECTION,
  subscribe: () => () => {},
};

export function DataLinkChrome({
  element,
  isSelected,
  isEditing,
  textColor,
}: {
  element: ShapeElement;
  isSelected: boolean;
  isEditing: boolean;
  textColor: string;
}) {
  const view = useDataLinkView(element.id);
  const zoom = useCanvasZoom();
  if (!view) return null;
  const adorn = zoom >= ADORNMENT_MIN_ZOOM;
  const live = view.state === 'live' ? view : null;
  const label = live?.eval.label?.trim();
  const badge = live?.eval.badge?.trim();
  return (
    <>
      {label && dataLabelShows(view, element.height, zoom) ? (
        <span
          data-data-link-label=""
          className="pointer-events-none absolute inset-x-3 truncate text-center text-[12px] leading-tight"
          style={{ color: textColor, bottom: 9 }}
        >
          {label}
        </span>
      ) : null}
      {adorn && badge ? (
        <DataBadge view={view} word={badge} left={typeof element.statusUrl === 'string'} />
      ) : null}
      {isSelected && !isEditing ? <SelectedCard element={element} view={view} /> : null}
    </>
  );
}

function DataBadge({ view, word, left }: { view: DataLinkView; word: string; left: boolean }) {
  const dot = dotOf(view);
  const field = view.link.badge ?? '';
  return (
    <HoverCard
      title={`${field}: ${word}`}
      line={
        view.state === 'live'
          ? `${field}: ${word}, from ${view.read.sourceName} in ${view.read.itemName}`
          : `${field}: ${word}`
      }
      description={
        view.state === 'live' ? `From ${view.read.sourceName} in ${view.read.itemName}.` : ''
      }
      className={`pointer-events-auto absolute bottom-0 z-[1] translate-y-1/2 ${left ? '-left-2.5' : '-right-2.5'}`}
    >
      <span
        role="img"
        aria-label={`${field} ${word}`}
        data-data-link-badge=""
        className="flex h-[18px] max-w-40 items-center gap-1 rounded-full bg-white px-1.5 shadow-sm ring-1 ring-slate-900/10 dark:bg-slate-800 dark:ring-white/15"
      >
        <span
          aria-hidden
          className="h-1.5 w-1.5 shrink-0 rounded-full bg-slate-400 dark:bg-slate-500"
          style={dot ? { backgroundColor: dot } : undefined}
        />
        <span
          aria-hidden
          className="truncate text-[10px] font-semibold leading-tight text-slate-700 dark:text-slate-200"
        >
          <span className="text-optical-centre">{word}</span>
        </span>
      </span>
    </HoverCard>
  );
}

// The card while this is the one shape selected (or its indicator asked for it), hidden while the pointer is down on
// the canvas (a drag) and while Link to Data or Data Rules is open over it, and closed by its own Escape until the
// selection changes.
function SelectedCard({ element, view }: { element: ShapeElement; view: DataLinkView }) {
  const selection = useOptionalSelectionStore() ?? NO_SELECTION;
  const alone = useStoreSlice(
    selection as SelectionStore,
    (s) => s.selectedId === element.id && s.multiSelectedIds.size <= 1,
  );
  const { actions, cardFor, store, dialogOpen } = useDataLinkMeta();
  const [closed, setClosed] = useState(false);
  const [dragging, setDragging] = useState(false);
  const shows = useRef(false);
  useEffect(() => {
    shows.current = alone;
  }, [alone]);
  useEffect(() => {
    let hid = false;
    const down = (e: PointerEvent) => {
      hid = !(e.target as Element | null)?.closest?.('[data-data-link-card]');
      if (hid) setDragging(true);
    };
    const up = (e: PointerEvent) => {
      // A finger's tap on the shape brings the card back as it lifts (a sheet on a phone, which may lie under the
      // finger): the click the browser sends after the lift must not press one of its rows (data-links.md "The row
      // card"). A press that began on a control is that control's tap, left alone.
      if (
        hid &&
        shows.current &&
        e.type === 'pointerup' &&
        !(e.target as Element | null)?.closest?.(
          'button, a, input, textarea, select, [role="button"], [contenteditable="true"]',
        )
      ) {
        swallowTapClick(e);
      }
      hid = false;
      setDragging(false);
    };
    window.addEventListener('pointerdown', down, true);
    window.addEventListener('pointerup', up, true);
    window.addEventListener('pointercancel', up, true);
    return () => {
      window.removeEventListener('pointerdown', down, true);
      window.removeEventListener('pointerup', up, true);
      window.removeEventListener('pointercancel', up, true);
    };
  }, []);
  const asked = cardFor === element.id;
  if (!actions || dialogOpen || dragging || (!alone && !asked) || (closed && !asked)) return null;
  return (
    <DataLinkCardFloat
      elementId={element.id}
      view={view}
      name={element.label ?? ''}
      actions={actions}
      readAt={store?.readAt(view.key)}
      onClose={() => {
        setClosed(true);
        store?.setCardFor(null);
      }}
    />
  );
}
