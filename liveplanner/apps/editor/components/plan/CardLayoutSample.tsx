'use client';

// The Layout tab's sample card (docs/specs/026-plan/item-types.md "Editing a type": Layout): a card of the type being
// edited, drawn by the card panel's own layouts (ItemPanelSample) at a real panel's size and scaled to fit its column,
// so it shows exactly what a card will. Built from the draft as it stands, with made-up values by kind and two
// short threads, and redrawn as the draft changes. Only a picture: inert and hidden from screen readers (the caption
// beside it names it); nothing in it is ever saved.
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { isBuiltInFieldId, type Item, type ItemTypeDef } from '@liveplanner/items';
import { useIsMobileViewport } from '@liveworkspace/workbench/hooks/ui/useIsMobileViewport';
import { ItemPanelSample } from './ItemPanel';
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
}: {
  // The draft, its layout the one to show.
  type: ItemTypeDef;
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
  return (
    <div
      ref={box}
      data-card-layout-sample={type.layout ?? 'command-center'}
      className="relative w-full overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900"
      style={{ height: Math.round(size.height * scale) }}
    >
      <div
        inert
        aria-hidden
        className="pointer-events-none absolute left-0 top-0 flex origin-top-left select-none flex-col bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-50"
        style={{ width: size.width, height: size.height, transform: `scale(${scale})` }}
      >
        <CardThreadsProvider value={threads}>
          <ItemPanelSample item={item} type={type} statuses={statuses} statusNames={statusNames} />
        </CardThreadsProvider>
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
