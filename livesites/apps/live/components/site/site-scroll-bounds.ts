'use client';
// The canvas keeps a site's pages in reach (docs/specs/004-interface-design/blueprints/site-editor-chrome.md "Layout and Fit"):
// a wheel, a pan or a zoom can bring the pages' top down only a little under the top chrome, and their foot up only a
// little above the canvas's bottom, never off into the empty canvas (Thomas, 2026-12-29: "dont let me scroll way off
// the top or bottom of a page"). Pages shorter than the canvas keep their top in place. Up and down only: the sides
// are the person's. Past that reach the pages stretch, softly and less the further they go, and spring back once the
// scroll rests (Thomas, 2026-12-29: "scrolling too far at the top or bottom feels jarring, should softly rubber
// band"); under reduced motion they stop at the reach, as before. When the pages themselves change size (an Undo that
// takes a section away, a page deleted) and leave their foot out of reach, the view eases them back, the same spring
// with no stretch first (at once under reduced motion).
import { useEffect } from 'react';
import { useOptionalEditorContext } from '@/app/site/[id]/EditorContext';
import { smoothZoomFor } from '@liveworkspace/workbench/lib/smooth-zoom';
import { LABEL_BAND } from './device/device-hold';
import { PAGE_FOOT } from './page-foot';
import { heldStage, topClearance } from './site-view';

/** Screen px the pages' top may come below the top chrome, and their foot above the canvas's bottom. */
export const TOP_SLACK = 48;
export const FOOT_SLACK = 96;

/** How far to move the pages up or down, in screen px, to bring them back in reach; 0 when they are. */
export function boundsShift(
  pages: { top: number; bottom: number },
  canvas: { top: number; bottom: number },
  clearance: number,
  /** A held device's own reach (heldReach), in place of the slack. */
  reach?: { highestTop: number; lowestFoot: number } | null,
): number {
  const highestTop = reach?.highestTop ?? canvas.top + clearance + TOP_SLACK;
  if (pages.top > highestTop) return highestTop - pages.top;
  const lowestFoot = reach?.lowestFoot ?? canvas.bottom - FOOT_SLACK;
  if (pages.bottom < lowestFoot) return Math.min(lowestFoot - pages.bottom, highestTop - pages.top);
  return 0;
}

/** The reach of a page that slides through a held device (device-preview.md "The device stays, the page moves"): its
 *  start stops under the strip at the screen's top and its end at the screen's foot, so neither leaves the device. The row measured is
 *  the page with its band above and its foot below. Null where no device is held. */
export function heldReach(
  canvas: DOMRect,
  view: { zoom: number; offset: { x: number; y: number } },
): { highestTop: number; lowestFoot: number } | null {
  const held = heldStage(canvas, view);
  if (!held) return null;
  return {
    highestTop: canvas.top + held.stage.start - LABEL_BAND * view.zoom,
    lowestFoot: canvas.top + held.stage.lowestFoot + PAGE_FOOT * view.zoom,
  };
}

/** The most screen px the pages stretch past their reach, however far the scroll goes. */
export const STRETCH = 120;
const GIVE = 0.55;
/** How long the scroll rests before the pages spring back, and how long the spring takes. */
export const REST_MS = 140;
export const SPRING_MS = 320;

/** How far the pages show past their reach for a scroll `raw` px past it: nearly all of a small one, ever less. */
export function stretchOf(raw: number): number {
  const r = Math.max(0, raw);
  return STRETCH * (1 - 1 / ((r * GIVE) / STRETCH + 1));
}

/** The scroll past the reach a stretch shows (stretchOf's inverse). */
export function rawOf(stretch: number): number {
  const d = Math.min(Math.max(0, stretch), STRETCH - 0.01);
  return (STRETCH / (STRETCH - d) - 1) * (STRETCH / GIVE);
}

/** Where to show pages that are `past` screen px beyond their reach (signed), given the stretch shown before: the
 *  scroll since is added to the scroll that stretch stood for, and shown stretched. */
export function stretched(past: number, shown: number): number {
  if (past === 0 || (shown !== 0 && Math.sign(past) !== Math.sign(shown))) shown = 0;
  const raw = rawOf(Math.abs(shown)) + (Math.abs(past) - Math.abs(shown));
  return Math.sign(past) * stretchOf(raw);
}

const ease = (t: number) => 1 - (1 - t) ** 3;

const reducedMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;

function pagesBox(): { top: number; bottom: number } | null {
  let top = Infinity;
  let bottom = -Infinity;
  for (const row of document.querySelectorAll<HTMLElement>('[data-site-page]')) {
    const box = row.getBoundingClientRect();
    if (box.height === 0) continue;
    top = Math.min(top, box.top);
    bottom = Math.max(bottom, box.bottom);
  }
  return top === Infinity ? null : { top, bottom };
}

export function useSiteScrollBounds(on: boolean): void {
  const ctx = useOptionalEditorContext();
  const viewport = ctx?.viewport;
  const main = ctx?.canvasMainRef;
  useEffect(() => {
    if (!on || !viewport || typeof window === 'undefined') return;
    let frame = 0;
    let rest: ReturnType<typeof setTimeout> | null = null;
    let spring = 0;
    // The stretch now shown (signed screen px past the reach), and the offset this hook last set, so a move of the
    // person's own is told apart from the spring's.
    let shown = 0;
    let setY: number | null = null;
    const stopSpring = () => {
      if (spring) window.cancelAnimationFrame(spring);
      spring = 0;
    };
    const move = (by: number) => {
      const { zoom, offset } = viewport.get();
      setY = offset.y + by / zoom;
      viewport.setOffset({ x: offset.x, y: setY });
    };
    const springBack = () => {
      rest = null;
      const from = shown;
      if (from === 0) return;
      const start = performance.now();
      const step = (now: number) => {
        const t = Math.min(1, (now - start) / SPRING_MS);
        const next = from * (1 - ease(t));
        const by = next - shown;
        shown = next;
        move(by);
        spring = t < 1 ? window.requestAnimationFrame(step) : 0;
        if (t >= 1) shown = 0;
      };
      spring = window.requestAnimationFrame(step);
    };
    const check = (resized = false) => {
      frame = 0;
      // Not while a zoom button's ease runs: moving the view would end it partway (smooth-zoom.ts `live`). Its last
      // frame calls this again, and the pages come back in reach then.
      if (smoothZoomFor(viewport).running()) return;
      const ours = !resized && setY !== null && Math.abs(viewport.get().offset.y - setY) < 0.5;
      setY = null;
      if (ours) return;
      // The person moved: the spring gives way to them.
      stopSpring();
      const canvas = main?.current?.getBoundingClientRect();
      const pages = pagesBox();
      if (!canvas || !pages) return;
      const reach = heldReach(canvas, viewport.get());
      const past = -boundsShift(pages, canvas, reach ? 0 : topClearance(canvas), reach);
      if (Math.abs(past) < 0.5) {
        shown = 0;
        return;
      }
      if (reducedMotion()) {
        shown = 0;
        move(-past);
        return;
      }
      if (resized) {
        // Nobody is scrolling: the whole way back is the spring's, from where the pages now stand.
        shown = past;
        if (rest) clearTimeout(rest);
        rest = null;
        springBack();
        return;
      }
      const next = stretched(past, shown);
      shown = next;
      if (Math.abs(next - past) >= 0.5) move(next - past);
      if (rest) clearTimeout(rest);
      rest = setTimeout(springBack, REST_MS);
    };
    // After the view has drawn, so the pages are measured where they now are.
    const unsubscribe = viewport.subscribe(() => {
      watch();
      if (!frame) frame = window.requestAnimationFrame(() => check());
    });
    // The pages' own size: their column, found again whenever it is drawn anew (a site opened, the canvas remounted).
    let watched: Element | null = null;
    const resizes =
      typeof ResizeObserver === 'undefined'
        ? null
        : new ResizeObserver(() => {
            if (frame) window.cancelAnimationFrame(frame);
            frame = window.requestAnimationFrame(() => check(true));
          });
    const watch = () => {
      const column = main?.current?.querySelector('[data-site-canvas]') ?? null;
      if (!resizes || column === watched) return;
      if (watched) resizes.unobserve(watched);
      watched = column;
      if (column) resizes.observe(column);
    };
    watch();
    return () => {
      unsubscribe();
      resizes?.disconnect();
      if (frame) window.cancelAnimationFrame(frame);
      if (rest) clearTimeout(rest);
      stopSpring();
    };
  }, [on, viewport, main]);
}
