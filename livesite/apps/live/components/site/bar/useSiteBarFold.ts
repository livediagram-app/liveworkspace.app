'use client';
// How the site's category bar fits its room (docs/specs/004-interface-design/site-editor.md "The category bar"),
// measured as the workbench's useBarFold measures: the whole bar is drawn once, every kind named, and where each
// button ends is kept; how many kinds show, and whether named, then follows from the room alone (siteBarFold), so
// folding never changes what it was measured from. One ResizeObserver on the card and the menu card, which the room
// is bounded by, and the corner card's event; nothing is measured again until the kinds or the UI scale change.
import { useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { editorViewportOf } from '@liveworkspace/workbench/lib/editor-viewport';
import {
  CORNER_CARD_EVENT,
  STRIP_NAMED_EVENT,
  stripRoomBesideMenu,
  stripTakesGap,
} from '@liveworkspace/workbench/components/canvas/menu-join';
import {
  MIN_NAMED_KINDS,
  siteBarFold,
  type SiteBarFold,
  type SiteBarMeasure,
} from './site-bar-model';

/** A breakpoint switch button drawn as its glyph alone (SiteFrameSwitch's `w-9`), in CSS px. */
const GLYPH_SWITCH_PX = 36;

/** Reads the measure off a bar drawn whole and named: kind buttons carry `data-category-bar-button` (More also
 *  `data-category-bar-more`); what closes the bar is `data-site-bar-trailing`, the breakpoint switch's named buttons
 *  narrowing to glyphs when the kinds do. Null when the bar is not laid out. */
export function measureSiteBar(card: HTMLElement): SiteBarMeasure | null {
  const box = card.getBoundingClientRect();
  if (box.width <= 0) return null;
  const kinds = [
    ...card.querySelectorAll<HTMLElement>(
      '[data-category-bar-button]:not([data-category-bar-more]):not([data-site-bar-trailing])',
    ),
  ].map((b) => b.getBoundingClientRect());
  const more = card.querySelector<HTMLElement>('[data-category-bar-more]')?.getBoundingClientRect();
  if (kinds.length === 0 || !more) return null;
  const gap = kinds.length > 1 ? Math.max(0, kinds[1]!.left - kinds[0]!.right) : 2;
  let saving = 0;
  for (const el of card.querySelectorAll<HTMLElement>('[data-site-bar-trailing]'))
    saving += Number(el.dataset.glyphSaving ?? 0) || 0;
  // The breakpoint switch's named buttons: as glyphs each is GLYPH_SWITCH_PX wide (w-9), at the card's scale.
  for (const radio of card.querySelectorAll<HTMLElement>('[data-site-frame-switch] [data-frame]')) {
    const r = radio.getBoundingClientRect();
    const scale = radio.offsetWidth > 0 ? r.width / radio.offsetWidth : 1;
    saving += Math.max(0, r.width - GLYPH_SWITCH_PX * scale);
  }
  return {
    scale: card.offsetWidth > 0 ? box.width / card.offsetWidth : 1,
    ends: kinds.map((r) => r.right - box.left),
    start: kinds[0]!.left - box.left,
    gap,
    more: more.width,
    trailing: box.right - more.right,
    trailingGlyphSaving: saving,
  };
}

/** The card's width with MIN_NAMED_KINDS kinds named, More and what closes the bar, in screen px. */
export function namedWidth(m: SiteBarMeasure): number {
  const last = m.ends[Math.min(MIN_NAMED_KINDS, m.ends.length) - 1] ?? m.start;
  return last + m.gap + m.more + m.trailing;
}

/** The bar's fold, or null while it is being measured (then it draws every kind named). */
export function useSiteBarFold(
  cardRef: RefObject<HTMLElement | null>,
  { enabled, key }: { enabled: boolean; key: string },
): SiteBarFold | null {
  const [fold, setFold] = useState<SiteBarFold | null>(null);
  const whole = useRef<{ key: string; measure: SiteBarMeasure } | null>(null);

  useLayoutEffect(() => {
    const card = cardRef.current;
    if (!enabled || !card || typeof ResizeObserver === 'undefined') return;
    const fit = () => {
      if (fold === null) {
        const measure = measureSiteBar(card);
        if (!measure) return;
        whole.current = { key, measure };
        // The bar's width with its fewest named kinds, kept on the card: the corner card drops its own names first
        // (cornerCardCompact) so the bar keeps its names as long as it can.
        const named = String(Math.ceil(namedWidth(measure)));
        if (card.dataset.stripNaturalWidth !== named) {
          card.dataset.stripNaturalWidth = named;
          window.dispatchEvent(new Event(STRIP_NAMED_EVENT));
        }
      } else if (whole.current?.key !== key) {
        // Other kinds or another scale: draw the whole bar once to measure it.
        whole.current = null;
        setFold(null);
        return;
      }
      if (!whole.current) return;
      const view = editorViewportOf(card);
      const menu = document.querySelector<HTMLElement>('[data-toolbar-menu]');
      const next = siteBarFold(
        whole.current.measure,
        stripRoomBesideMenu(view.width, view.left, menu, stripTakesGap(card)),
      );
      if (!fold || next.labels !== fold.labels || next.shown !== fold.shown) setFold(next);
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(card);
    const menu = document.querySelector<HTMLElement>('[data-toolbar-menu]');
    if (menu) observer.observe(menu);
    window.addEventListener(CORNER_CARD_EVENT, fit);
    window.addEventListener('resize', fit);
    return () => {
      observer.disconnect();
      window.removeEventListener(CORNER_CARD_EVENT, fit);
      window.removeEventListener('resize', fit);
    };
  }, [cardRef, enabled, key, fold]);

  return enabled ? fold : null;
}
