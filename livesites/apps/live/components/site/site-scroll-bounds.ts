'use client';
// The canvas keeps a site's pages in reach (docs/specs/004-interface-design/blueprints/site-editor-chrome.md "Layout and Fit"):
// a wheel, a pan or a zoom can bring the pages' top down only a little under the top chrome, and their foot up only a
// little above the canvas's bottom, never off into the empty canvas (Thomas, 2026-12-29: "dont let me scroll way off
// the top or bottom of a page"). Pages shorter than the canvas keep their top in place. Up and down only: the sides
// are the person's.
import { useEffect } from 'react';
import { useOptionalEditorContext } from '@/app/site/[id]/EditorContext';
import { smoothZoomFor } from '@liveworkspace/workbench/lib/smooth-zoom';
import { topClearance } from './site-view';

/** Screen px the pages' top may come below the top chrome, and their foot above the canvas's bottom. */
export const TOP_SLACK = 48;
export const FOOT_SLACK = 96;

/** How far to move the pages up or down, in screen px, to bring them back in reach; 0 when they are. */
export function boundsShift(
  pages: { top: number; bottom: number },
  canvas: { top: number; bottom: number },
  clearance: number,
): number {
  const highestTop = canvas.top + clearance + TOP_SLACK;
  if (pages.top > highestTop) return highestTop - pages.top;
  const lowestFoot = canvas.bottom - FOOT_SLACK;
  if (pages.bottom < lowestFoot) return Math.min(lowestFoot - pages.bottom, highestTop - pages.top);
  return 0;
}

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
    const check = () => {
      frame = 0;
      // Not while a zoom button's ease runs: moving the view would end it partway (smooth-zoom.ts `live`). Its last
      // frame calls this again, and the pages come back in reach then.
      if (smoothZoomFor(viewport).running()) return;
      const canvas = main?.current?.getBoundingClientRect();
      const pages = pagesBox();
      if (!canvas || !pages) return;
      const dy = boundsShift(pages, canvas, topClearance(canvas));
      if (Math.abs(dy) < 0.5) return;
      const { zoom, offset } = viewport.get();
      viewport.setOffset({ x: offset.x, y: offset.y + dy / zoom });
    };
    // After the view has drawn, so the pages are measured where they now are.
    const unsubscribe = viewport.subscribe(() => {
      if (!frame) frame = window.requestAnimationFrame(check);
    });
    return () => {
      unsubscribe();
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [on, viewport, main]);
}
