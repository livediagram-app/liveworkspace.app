'use client';
// An empty page's first prompt (docs/specs/004-interface-design/site-editor.md "Sections", "An empty page asks for its
// first section"): on an Editor's canvas, a page with no sections of its own keeps a band of room between its header
// and its footer (an editor-only slot in the frame, never in Preview or a published page), and this card sits centred
// in it: Add Your First Section, four quick picks that add their kind's layout at the top of the page, and Browse All
// Sections, which opens the Intro gallery. It is drawn at screen size whatever the zoom, as the Add Section pill is,
// and fades and rises in (at once under reduced motion). While Build with AI writes the page (pages/page-build.ts) the
// card is PageBuildCard instead: the skeleton and Cancel, or why it failed.
import { useLayoutEffect, useRef, useState } from 'react';
import { Button, EmptyState } from '@liveworkspace/ui';
import { lucidePlus } from '@liveworkspace/icons/lucide';
import { lucideGlyph } from '@livesites/ui';
import type { SectionKind } from '@livesites/design/site';
import { LIBRARY_KINDS, variantsOf } from '@livesites/templates/site';
import type { EditorPageRender, RenderedSection } from './site-render-cache';
import { kindGlyph } from './bar/kind-icons';
import { requestBarFlyout } from './site-editor-store';
import { PageBuildCard } from './pages/PageBuildCard';
import { usePageBuild } from './pages/page-build';

const Plus = lucideGlyph(lucidePlus, 18);

/** The slot's id among the frame's drawn sections: never a section's (they are `s…`), so a press on it picks nothing. */
export const EMPTY_SLOT_ID = 'editor-empty-page';

/** The quick picks: a kind, its name on the button, and the layout it adds (its kind's first, About's the words beside a
 *  picture). */
export const EMPTY_PAGE_PICKS: readonly { kind: SectionKind; label: string; variant: string }[] = [
  { kind: 'hero', label: 'Hero', variant: firstVariant('hero') },
  { kind: 'features', label: 'Features', variant: firstVariant('features') },
  { kind: 'text', label: 'About', variant: 'text.image' },
  { kind: 'contact', label: 'Contact', variant: firstVariant('contact') },
];

function firstVariant(kind: SectionKind): string {
  return variantsOf(kind)[0]?.id ?? `${kind}.${kind}`;
}

/** The gallery Browse All Sections opens (site-galleries.ts' Intro). */
export const BROWSE_GALLERY = 'heroes';

/** Room kept round the card in the slot, at screen size. */
const SLOT_PAD = 56;

/** Whether a page's render holds nothing of its own: only the site's header and footer. */
export function pageIsEmpty(render: EditorPageRender): boolean {
  return render.sections.every((s) => s.kind === 'header' || s.kind === 'footer');
}

/** The render with the editor's empty slot after its header: `height` world px of room, drawn by a class rule (no
 *  inline style), and no `data-section`, so the frame never picks it or draws an Add Section line for it. */
export function withEmptySlot(render: EditorPageRender, height: number): EditorPageRender {
  const slot: RenderedSection = {
    id: EMPTY_SLOT_ID,
    kind: 'text',
    html: '<div data-editor-empty-slot="" class="ls-editor-empty-slot" aria-hidden="true"></div>',
    css: `.ls-editor-empty-slot{height:${Math.round(height)}px}`,
  };
  const at = render.sections[0]?.kind === 'header' ? 1 : 0;
  return {
    ...render,
    sections: [...render.sections.slice(0, at), slot, ...render.sections.slice(at)],
  };
}

/** The slot's height in world px for a card `cardHeight` screen px tall at `zoom`. */
export function emptySlotHeight(cardHeight: number, zoom: number): number {
  return (cardHeight + SLOT_PAD * 2) * screenScale(zoom);
}

const screenScale = (zoom: number) => Math.min(1 / zoom, 6);

/** The card, over the frame's slot: placed where the slot is drawn (measured from the frame's shadow root), told its
 *  own height so the slot keeps room for it. */
export function EmptyPageCard({
  pageId,
  zoom,
  onAdd,
  onHeight,
}: {
  /** The page it stands on, for its build (Build with AI). */
  pageId?: string;
  zoom: number;
  /** A quick pick pressed: its layout, to add at the top of the page. */
  onAdd: (variantId: string) => void;
  /** The card's own height in screen px, as drawn. */
  onHeight: (height: number) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState<{ top: number; height: number } | null>(null);
  const build = usePageBuild(pageId);
  const report = useRef(onHeight);
  useLayoutEffect(() => {
    report.current = onHeight;
  });
  useLayoutEffect(() => {
    const wrap = box.current?.parentElement;
    const host = wrap?.querySelector<HTMLElement>('[data-site-frame]');
    const inner = card.current;
    if (!wrap || !host || !inner) return;
    const measure = () => {
      const slot = host.shadowRoot?.querySelector<HTMLElement>('[data-editor-empty-slot]');
      report.current(inner.offsetHeight);
      if (!slot) return;
      const h = host.getBoundingClientRect();
      // Screen px to the frame's own px: the canvas's zoom, as drawn.
      const scale = host.offsetWidth ? h.width / host.offsetWidth : 1;
      const s = slot.getBoundingClientRect();
      const next = { top: (s.top - h.top) / scale, height: s.height / scale };
      setPlace((was) =>
        was && Math.abs(was.top - next.top) < 0.5 && Math.abs(was.height - next.height) < 0.5
          ? was
          : next,
      );
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(host);
    ro.observe(inner);
    return () => ro.disconnect();
  }, [zoom]);
  const scale = screenScale(zoom);
  return (
    <div
      ref={box}
      data-empty-page-card=""
      className="pointer-events-none absolute inset-x-0 z-10 flex items-center justify-center"
      style={place ? { top: place.top, height: place.height } : { top: 0, height: 0, opacity: 0 }}
    >
      <div
        ref={card}
        className="pointer-events-auto w-[26rem] max-w-[calc(100vw-2rem)] origin-center"
        style={{ transform: `scale(${scale})` }}
        onPointerDown={(e) => e.stopPropagation()}
      >
        {/* Keyed on being placed, so it fades and rises in where it stands, not from the frame's top. */}
        <div
          key={place ? 'in' : 'out'}
          className={
            place
              ? 'animate-fly-up-in rounded-2xl shadow-lg motion-reduce:animate-none'
              : 'invisible'
          }
        >
          {build ? (
            <PageBuildCard build={build} />
          ) : (
            <EmptyState
              icon={<Plus />}
              title="Add Your First Section"
              description="Start with one of these, or browse every kind of section."
            >
              <div className="flex flex-col items-center gap-3">
                <div
                  role="group"
                  aria-label="Quick Picks"
                  className="grid grid-cols-2 gap-2 sm:grid-cols-4"
                >
                  {EMPTY_PAGE_PICKS.map((pick) => (
                    <button
                      key={pick.kind}
                      type="button"
                      data-empty-pick={pick.kind}
                      onClick={() => onAdd(pick.variant)}
                      className="flex h-[4.5rem] w-[5.25rem] cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl bg-white text-xs font-semibold text-slate-700 ring-1 ring-slate-200 transition hover:-translate-y-px hover:text-slate-900 hover:shadow-md hover:ring-slate-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 motion-reduce:transition-none motion-reduce:hover:translate-y-0 dark:bg-slate-800 dark:text-slate-200 dark:ring-slate-700 dark:hover:text-white dark:hover:ring-slate-600"
                    >
                      <span aria-hidden className="text-brand-700 dark:text-brand-300">
                        {kindGlyph(LIBRARY_KINDS.find((k) => k.kind === pick.kind)?.icon ?? '')}
                      </span>
                      <span>{pick.label}</span>
                    </button>
                  ))}
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  data-empty-browse=""
                  onClick={(e) => requestBarFlyout(BROWSE_GALLERY, e.detail === 0)}
                >
                  Browse All Sections
                </Button>
              </div>
            </EmptyState>
          )}
        </div>
      </div>
    </div>
  );
}
