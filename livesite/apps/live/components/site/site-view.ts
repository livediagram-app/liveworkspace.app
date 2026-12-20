'use client';
// Moving the canvas to the site (docs/specs/004-interface-design/site-editor.md "The canvas"): Fit frames a page's row
// of frames across the canvas's width, and choosing a page in the Pages panel brings its row to the top. The world's
// transform is `scale(zoom) translate(offset)` about the canvas's centre c, so a world point p sits on screen at
// c + (p + offset - c) * zoom, and the offset that puts p at screen point s is (s - c) / zoom + c - p.
import { useCallback } from 'react';
import type { Breakpoint } from '@livesite/design/site';
import { useOptionalEditorContext } from '@/app/design/[id]/EditorContext';

const PAD = 48;
const TOP = 88;

function rowOf(pageId?: string | null): HTMLElement | null {
  if (typeof document === 'undefined') return null;
  if (pageId) {
    const el = document.querySelector<HTMLElement>(`[data-site-page="${CSS.escape(pageId)}"]`);
    if (el) return el;
  }
  return document.querySelector<HTMLElement>('[data-site-page]');
}

/** The open site's Fit, for the editor's tab-entry framing (useEditorViewport), which frames a site tab with it in
 *  place of the elements' fit. Set by the site panels while a site is open. */
export const siteFitRef: { current: (() => void) | null } = { current: null };

/** The offset that puts world coordinate `p` at screen coordinate `s`, the canvas's centre at `c`. */
export const offsetFor = (s: number, c: number, zoom: number, p: number): number =>
  (s - c) / zoom + c - p;

export function useSiteView() {
  const ctx = useOptionalEditorContext();
  const main = ctx?.canvasMainRef;
  const setZoom = ctx?.setViewportZoom;
  const setOffset = ctx?.setViewportOffset;
  const viewport = ctx?.viewport;
  /** The page's row across the canvas, at no more than 100%. */
  const fit = useCallback(
    (pageId?: string | null) => {
      const row = rowOf(pageId);
      const rect = main?.current?.getBoundingClientRect();
      if (!row || !rect || !setZoom || !setOffset) return;
      const width = row.offsetWidth;
      // A phone's canvas gives the one frame nearly its whole width.
      const pad = rect.width < 640 ? 12 : PAD;
      const zoom = Math.max(0.08, Math.min(1, (rect.width - pad * 2) / width));
      setZoom(zoom);
      setOffset({
        x: offsetFor((rect.width - width * zoom) / 2, rect.width / 2, zoom, row.offsetLeft),
        y: offsetFor(TOP, rect.height / 2, zoom, row.offsetTop),
      });
    },
    [main, setZoom, setOffset],
  );
  /** The page's row at the top of the canvas, the zoom kept. */
  const focus = useCallback(
    (pageId: string) => {
      const row = rowOf(pageId);
      const rect = main?.current?.getBoundingClientRect();
      if (!row || !rect || !setOffset || !viewport) return;
      const { zoom, offset } = viewport.get();
      setOffset({ x: offset.x, y: offsetFor(TOP, rect.height / 2, zoom, row.offsetTop) });
    },
    [main, setOffset, viewport],
  );
  /** A section brought into view, the zoom kept (docs/specs/030-site/section-comments.md "On the canvas"): its top
   *  near the canvas's top in the frame named, and that frame across the canvas when it is off to a side. Without a
   *  section (a detached thread), the page's row at the top. Again a moment later, after a tab's first framing. */
  const section = useCallback(
    (pageId: string, sectionId: string | null, frame: Breakpoint) => {
      const place = () => {
        const rect = main?.current?.getBoundingClientRect();
        if (!rect || !setOffset || !viewport) return;
        const row = rowOf(pageId);
        const host = row?.querySelector<HTMLElement>(`[data-site-frame="${frame}"]`) ?? null;
        const target = sectionId
          ? host?.shadowRoot?.querySelector<HTMLElement>(
              `[data-section="${CSS.escape(sectionId)}"]`,
            )
          : null;
        const box = (target ?? row)?.getBoundingClientRect();
        if (!box) return;
        const { zoom, offset } = viewport.get();
        const frameBox = (host ?? row)!.getBoundingClientRect();
        const dy = (rect.top + TOP - box.top) / zoom;
        let dx = 0;
        if (frameBox.left < rect.left || frameBox.right > rect.right) {
          const room = rect.width - frameBox.width;
          const left = room > PAD * 2 ? rect.left + room / 2 : rect.left + PAD;
          dx = (left - frameBox.left) / zoom;
        }
        setOffset({ x: offset.x + dx, y: offset.y + dy });
      };
      place();
      window.setTimeout(place, 450);
    },
    [main, setOffset, viewport],
  );
  return { fit, focus, section };
}
