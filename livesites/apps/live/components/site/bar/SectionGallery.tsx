'use client';
// A gallery's flyout on the site's category bar (docs/specs/004-interface-design/site-editor.md "The category bar"):
// livediagram's Diagrams gallery (the workbench's PreviewGalleryTab), its kinds down the rail (a row of chips on a
// phone) and the open kind's layouts as cards two across. Every card always shows its preview, the section renderer
// drawing it at Desktop width in the site's own style (SectionThumb); a press inserts it where the Section Library
// puts it, a drag drops it on the page. The kind last opened in each gallery is kept in this browser.
import { lazy, Suspense, type DragEvent, type ReactNode } from 'react';
import type { Site } from '@livesites/design/site';
import {
  createPreviewGalleryTab,
  PreviewCard,
  PreviewCardGrid,
} from '@liveworkspace/workbench/components/palette/PreviewGalleryTab';
import {
  createPaletteSides,
  type PaletteSides,
} from '@liveworkspace/workbench/components/palette/palette-sides';
import type { RailSection } from '@liveworkspace/workbench/components/palette/palette-tools-nav';
import { PointerWords } from '@liveworkspace/workbench/components/palette/PointerWords';
import { useCoarsePointer } from '@liveworkspace/workbench/hooks/ui/useCoarsePointer';
import { PaletteCategoryBrowser } from '@/components/palette/PaletteCategoryBrowser';
import { VARIANT_DRAG_TYPE } from '../library/library-model';
import { cardDrags, type SectionCard } from './site-bar-categories';

const { PreviewGalleryTab } = createPreviewGalleryTab({ PaletteCategoryBrowser });
const SectionThumb = lazy(() => import('./SectionThumb'));

/** One of a gallery's kinds: its rail entry and its cards. */
export type SectionGalleryGroup = {
  id: string;
  label: string;
  icon: ReactNode;
  items: SectionCard[];
  // The heading the side files it under (a connected kind's app).
  section?: RailSection | undefined;
};

const STORES = new Map<string, PaletteSides<string>>();

/** The kind a gallery remembers, kept in this browser (as livediagram's Diagrams gallery keeps its group). */
export function galleryKindStore(
  galleryId: string,
  kinds: readonly string[],
): PaletteSides<string> {
  const key = `${galleryId}:${kinds.join('|')}`;
  let store = STORES.get(key);
  if (!store) {
    store = createPaletteSides(`livesites:gallery:${galleryId}`, kinds.length ? kinds : ['none']);
    STORES.set(key, store);
  }
  return store;
}

/** A search over the gallery: a card whose name starts with the words first, then one whose name or line holds them. */
export function rankCards(query: string, items: readonly SectionCard[]): SectionCard[] {
  const q = query.trim().toLowerCase();
  if (!q) return [...items];
  const score = (c: SectionCard) => {
    const name = c.label.toLowerCase();
    if (name.startsWith(q)) return 0;
    if (name.includes(q)) return 1;
    if (`${c.description} ${c.kind}`.toLowerCase().includes(q)) return 2;
    return 3;
  };
  return items
    .map((c) => ({ c, s: score(c) }))
    .filter((x) => x.s < 3)
    .sort((a, b) => a.s - b.s)
    .map((x) => x.c);
}

export function SectionGallery({
  site,
  galleryId,
  name,
  groups,
  onInsert,
  footerLine,
}: {
  site: Site;
  galleryId: string;
  /** The gallery's name, the browse's root. */
  name: string;
  groups: readonly SectionGalleryGroup[];
  onInsert: (card: SectionCard) => void;
  /** What the footer says of a pointed-at card: its line and where a press puts it. */
  footerLine: (card: SectionCard) => string;
}) {
  const store = galleryKindStore(
    galleryId,
    groups.map((g) => g.id),
  );
  const group = store.useSide();
  const coarse = useCoarsePointer();
  return (
    <PreviewGalleryTab<SectionCard>
      root={name}
      things="sections"
      groups={groups}
      group={group}
      onGroup={(id) => {
        if (store.isSide(id)) store.setSide(id);
      }}
      search={rankCards}
      renderCards={(items, onHover, sizing) => (
        <PreviewCardGrid hug>
          {items.map((card, i) => (
            <SectionCardView
              key={card.id}
              card={card}
              index={i}
              site={site}
              sizing={sizing ?? false}
              coarse={coarse}
              onHover={onHover}
              onInsert={onInsert}
            />
          ))}
        </PreviewCardGrid>
      )}
      footerItem={(card) => ({
        name: card.label,
        text: <PointerWords text={footerLine(card)} />,
      })}
      searchInput={{
        placeholder: 'Search sections…',
        ariaLabel: `Search ${name}`,
        clearAriaLabel: 'Clear the section search',
        clearDescription: `Clear the search over every section in ${name}.`,
      }}
      telemetry={{ openedType: 'SiteGalleryKind', searchedType: 'SiteGallerySearch' }}
      hint={{
        click: 'Click one to add it, or drag it onto the page.',
        touch: 'Tap one to add it.',
      }}
    />
  );
}

const PLATE_FALLBACK = (
  <span className="block h-32 w-full animate-pulse bg-slate-100 motion-reduce:animate-none dark:bg-slate-800" />
);

/** One layout's card: its preview, always drawn, over its name (with In Use) and its line. */

function SectionCardView({
  card,
  index,
  site,
  sizing,
  coarse,
  onHover,
  onInsert,
}: {
  card: SectionCard;
  index: number;
  site: Site;
  // Drawn unseen to size the gallery's pane: the plate alone, no render.
  sizing: boolean;
  coarse: boolean;
  onHover: (card: SectionCard | null) => void;
  onInsert: (card: SectionCard) => void;
}) {
  const reason = card.disabled?.reason;
  const drags = cardDrags(card);
  const variant = card.variant;
  return (
    <PreviewCard
      index={index}
      paper={site.theme.palette.background}
      // One card a row, the section filling its width (Thomas, 2026-12-28: "palette previews still not effective, too
      // hard to see"): twice the size two across gave, its height its own up to a cap.
      wide
      plateHeight="auto"
      preview={
        sizing ? (
          <span className="block h-32 w-full" />
        ) : (
          <Suspense fallback={PLATE_FALLBACK}>
            <SectionThumb site={site} previewKey={card.previewKey} />
          </Suspense>
        )
      }
      name={
        <>
          <span className="truncate">{card.label}</span>
          {card.badge ? (
            <span
              data-card-badge=""
              className="inline-flex h-4 shrink-0 items-center rounded-full bg-brand-50 px-1.5 text-[10px] font-semibold text-brand-700 dark:bg-brand-500/15 dark:text-brand-200"
            >
              <span className="text-optical-line">{card.badge}</span>
            </span>
          ) : null}
        </>
      }
      blurb={<PointerWords text={card.blurb ?? card.description} />}
      active={false}
      disabled={!!reason}
      data-flyout-item=""
      data-section-card={card.id}
      aria-label={card.badge ? `${card.label}, ${card.badge}` : card.label}
      aria-description={
        reason ?? (coarse ? 'Tap to add it.' : 'Click to add it, or drag it onto the page.')
      }
      aria-disabled={reason ? true : undefined}
      onClick={reason ? undefined : () => onInsert(card)}
      draggable={drags || undefined}
      onDragStart={
        drags && variant
          ? (e: DragEvent) => {
              e.dataTransfer.setData(VARIANT_DRAG_TYPE, variant);
              e.dataTransfer.effectAllowed = 'copy';
            }
          : undefined
      }
      onPointerEnter={() => onHover(card)}
      onFocus={() => onHover(card)}
    />
  );
}
