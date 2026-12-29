'use client';
// A click on the empty canvas around the pages, outside every frame, closes the right panel and lets go of the
// selection (Thomas, 2026-12-29: "if I click on the canvas around the page - outside it - close the right sidebar").
// A drag that pans the canvas is not a click, and a press on a page, a label or any control is left to them.
import { useEffect } from 'react';
import { useOptionalEditorContext } from '@/app/site/[id]/EditorContext';
import { setSiteEditor, siteEditorState } from './site-editor-store';

/** How far a press may travel and still be a click, in screen px. */
export const CLICK_SLOP = 4;

const KEEP =
  '[data-site-frame], [data-site-page-label], [data-site-frame-label], button, a, input, textarea, select, label, [role="button"], [role="menu"], [role="dialog"], [contenteditable="true"]';

/** Whether a press at `target` is on the empty canvas: inside the canvas, and on none of its pages or controls. */
export function isEmptyCanvas(target: EventTarget | null, main: HTMLElement): boolean {
  if (!(target instanceof Element) || !main.contains(target)) return false;
  return target.closest(KEEP) === null;
}

export function useCanvasClickAway(on: boolean): void {
  const main = useOptionalEditorContext()?.canvasMainRef;
  useEffect(() => {
    const el = main?.current;
    if (!on || !el) return;
    let from: { x: number; y: number } | null = null;
    const down = (e: PointerEvent) => {
      from = e.button === 0 && isEmptyCanvas(e.target, el) ? { x: e.clientX, y: e.clientY } : null;
    };
    const up = (e: PointerEvent) => {
      const start = from;
      from = null;
      if (!start || Math.hypot(e.clientX - start.x, e.clientY - start.y) > CLICK_SLOP) return;
      if (!isEmptyCanvas(e.target, el)) return;
      const s = siteEditorState();
      if (s.selection || s.panel) setSiteEditor({ selection: null, panel: null });
    };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointerup', up);
    return () => {
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointerup', up);
    };
  }, [on, main]);
}
