'use client';

// The Layout tab's sample card (docs/specs/026-plan/item-types.md "Editing a type": Layout): a card of the type being
// edited, drawn by the card panel's own layouts (ItemPanelSample) at a real panel's size and scaled to fit its column,
// so it shows exactly what a card will. Built from the draft as it stands, with made-up values by kind and two
// short threads, and redrawn as the draft changes. Only a picture: inert and hidden from screen readers (the caption
// beside it names it); nothing in it is ever saved, and nothing in it reads the network (its plan has no items scope,
// so no picture or history is fetched). The field just added or changed opens on its tab and scrolls into view, so a
// live edit can always be seen.
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { isBuiltInFieldId, type Item, type ItemTypeDef } from '@liveplanner/items';
import { useIsMobileViewport } from '@liveworkspace/workbench/hooks/ui/useIsMobileViewport';
import { ItemPanelSample } from './ItemPanel';
import { PlanProvider, usePlan } from './PlanContext';
import { sampleCard, sampleThreadsContext } from './item-type-display-sample';
import { CardThreadsProvider } from './threads/CardThreadsContext';

// The size the sample is drawn at before it is scaled: a desktop card panel's width (the Dialog's `3xl`), or a
// phone's, and a height that shows the header, the signature part and the first fields.
export const CARD_SAMPLE_SIZE = {
  desktop: { width: 768, height: 500 },
  phone: { width: 390, height: 330 },
} as const;

export function CardLayoutSample({
  type,
  statuses,
  statusNames,
  focus,
}: {
  // The draft, its layout the one to show.
  type: ItemTypeDef;
  // The field to bring into view (the newest or last edited one), if any.
  focus?: string | undefined;
  statuses: readonly { status: string; name: string }[];
  statusNames: ReadonlyMap<string, string>;
}) {
  const mobile = useIsMobileViewport();
  const size = mobile ? CARD_SAMPLE_SIZE.phone : CARD_SAMPLE_SIZE.desktop;
  const box = useRef<HTMLDivElement>(null);
  // The column's width; until it is measured (and where nothing measures, as in tests), the drawn size.
  const [width, setWidth] = useState<number>(size.width);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const read = () => {
      if (el.clientWidth > 0) setWidth(el.clientWidth);
    };
    read();
    if (typeof ResizeObserver === 'undefined') return;
    const watch = new ResizeObserver(read);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  const scale = Math.min(1, width / size.width);
  // One sample per draft: a change of layout, a field or a setting redraws it, a resize only rescales it.
  const item = useMemo(() => offeredOnly(sampleCard(type), type), [type]);
  const threads = useMemo(() => sampleThreadsContext(type, item.id), [type, item.id]);
  // The plan as the sample reads it: the same, less where its cards' pictures and history are read from.
  const plan = usePlan();
  const offline = useMemo(() => (plan ? { ...plan, itemsScope: null } : undefined), [plan]);
  const inner = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const root = inner.current;
    if (!focus || !root) return;
    // A lazy layout's code may still be arriving: look again for a few frames.
    let frame = 0;
    let tries = 0;
    const find = () => {
      if (bringIntoView(root, focus)) return;
      if (++tries < 40) frame = requestAnimationFrame(find);
    };
    find();
    return () => cancelAnimationFrame(frame);
  }, [focus, type]);
  return (
    <div
      ref={box}
      data-card-layout-sample={type.layout ?? 'command-center'}
      className="relative w-full overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900"
      style={{ height: Math.round(size.height * scale) }}
    >
      <div
        ref={inner}
        inert
        aria-hidden
        className="pointer-events-none absolute left-0 top-0 flex origin-top-left select-none flex-col bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-50"
        style={{ width: size.width, height: size.height, transform: `scale(${scale})` }}
      >
        <PlanProvider value={offline}>
          <CardThreadsProvider value={threads}>
            <ItemPanelSample
              // Keyed by the field to show, so the panel opens again on the tab holding it.
              key={focus ?? ''}
              item={item}
              type={type}
              statuses={statuses}
              statusNames={statusNames}
              openOn={focus}
            />
          </CardThreadsProvider>
        </PlanProvider>
      </div>
    </div>
  );
}

// The sample with only the built-in values its type offers (title and status always), so no Details row says "Not a
// {Type} field" for a value the sample made up; custom values are already the type's own.
export function offeredOnly(item: Item, type: ItemTypeDef): Item {
  const offered = new Set<string>(type.fields);
  const fields = Object.fromEntries(
    Object.entries(item.fields).filter(
      ([k]) => k === 'title' || k === 'status' || !isBuiltInFieldId(k) || offered.has(k),
    ),
  );
  return { ...item, fields };
}

// Scrolls the sample's scrolling column so the field's row sits near its top; false while the row is not drawn yet.
export function bringIntoView(root: HTMLElement, field: string): boolean {
  const row = root.querySelector<HTMLElement>(`[data-item-field="${CSS.escape(field)}"]`);
  if (!row) return false;
  for (let box = row.parentElement; box && box !== root; box = box.parentElement) {
    if (box.scrollHeight <= box.clientHeight) continue;
    const overflow = getComputedStyle(box).overflowY;
    if (overflow !== 'auto' && overflow !== 'scroll') continue;
    // Both rectangles are scaled alike, so the offset is measured in the box's own scroll units by its height ratio.
    const ratio = box.getBoundingClientRect().height / box.clientHeight || 1;
    const offset = (row.getBoundingClientRect().top - box.getBoundingClientRect().top) / ratio;
    box.scrollTop = Math.max(0, box.scrollTop + offset - 12);
  }
  return true;
}

// The field a sample brings into view: the last one the draft adds, renames or changes against the type the editor
// opened on (a new type's starting fields), so an edit made on another tab is in sight on Layout.
export type SampleBaseline = Pick<ItemTypeDef, 'fields' | 'custom' | 'fieldLabels'>;

export function sampleFocus(draft: SampleBaseline, saved: SampleBaseline): string | undefined {
  const before = new Set<string>(saved.fields);
  const customOf = (t: SampleBaseline, id: string) =>
    JSON.stringify(t.custom?.find((c) => c.id === id) ?? null);
  const nameOf = (t: SampleBaseline, id: string) =>
    (t.fieldLabels as Readonly<Record<string, string>> | undefined)?.[id];
  const changed = draft.fields.filter(
    (f) =>
      !before.has(f) ||
      customOf(draft, f) !== customOf(saved, f) ||
      nameOf(draft, f) !== nameOf(saved, f),
  );
  return changed.at(-1);
}
