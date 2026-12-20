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
// The room kept under the floating top chrome, in screen px.
const CHROME_GAP = 12;

// The floating chrome along the canvas's top (docs/specs/004-interface-design/site-editor.md "The canvas"): the site
// toolbar's stack, the corner cards, and a standing palette tray (a guest's name tray) under the toolbar.
const TOP_CHROME =
  '[data-top-center-stack], [data-corner-row], [data-corner-actions], [data-palette-tray], [data-name-tray] > *';

/** How far down the canvas the floating top chrome reaches, from the canvas's top, in screen px: the least a page's
 *  title, its frames' labels or a section brought into view may sit at. */
export function topClearance(canvas: Pick<DOMRect, 'top' | 'height'>): number {
  if (typeof document === 'undefined') return TOP;
  let bottom = 0;
  for (const el of document.querySelectorAll<HTMLElement>(TOP_CHROME)) {
    const box = el.getBoundingClientRect();
    if (box.width === 0 || box.height === 0 || box.top > canvas.top + canvas.height / 3) continue;
    bottom = Math.max(bottom, box.bottom - canvas.top);
  }
  return bottom > 0 ? bottom + CHROME_GAP : TOP;
}

/** The topmost of a row's words drawn above its frames (the page's title, each frame's label), on screen. */
function rowTextTop(row: HTMLElement): number {
  let top = row.getBoundingClientRect().top;
  for (const el of row.querySelectorAll<HTMLElement>(
    '[data-site-page-label], [data-site-frame-label]',
  ))
    top = Math.min(top, el.getBoundingClientRect().top);
  return top;
}

/** The screen y a row's text should move by to clear the chrome: 0 when it already does. */
export const clearShift = (textTop: number, canvasTop: number, clearance: number): number =>
  Math.max(0, canvasTop + clearance - textTop);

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
      const now = rowNow(row, viewport?.get().zoom ?? zoom);
      // The row's top at TOP, then lower if its text would sit under the top chrome.
      const textTop = rect.top + TOP - textAboveAt(now, zoom);
      const top = TOP + clearShift(textTop, rect.top, topClearance(rect));
      setZoom(zoom);
      setOffset({
        x: offsetFor((rect.width - width * zoom) / 2, rect.width / 2, zoom, row.offsetLeft),
        y: offsetFor(top, rect.height / 2, zoom, row.offsetTop),
      });
      settle(row, main?.current ?? null, viewport, setOffset);
    },
    [main, setZoom, setOffset, viewport],
  );
  /** The page's row at the top of the canvas, the zoom kept. */
  const focus = useCallback(
    (pageId: string) => {
      const row = rowOf(pageId);
      const rect = main?.current?.getBoundingClientRect();
      if (!row || !rect || !setOffset || !viewport) return;
      const { zoom, offset } = viewport.get();
      const textTop = rect.top + TOP - textAboveAt(rowNow(row, zoom), zoom);
      const top = TOP + clearShift(textTop, rect.top, topClearance(rect));
      setOffset({ x: offset.x, y: offsetFor(top, rect.height / 2, zoom, row.offsetTop) });
      settle(row, main?.current ?? null, viewport, setOffset);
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
        const clear = topClearance(rect);
        const dy = row ? sectionShift(box.top, rowTextTop(row), rect, clear) / zoom : 0;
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

/** Where a row's text (its page title, its frames' labels) will start above the row's top, in screen px, at zoom
 *  `z1`, read from how it is drawn now at `z0`. The text hangs from the label band's foot (the frames' top): the band
 *  scales with the zoom, the text is drawn at screen size (scaled by 1/zoom, at most 6x). */
export function textAboveAt(
  now: { band: number; textAboveBandFoot: number; zoom: number },
  z1: number,
): number {
  const capped = (z: number) => Math.min(1, 6 * z);
  const atOne = now.textAboveBandFoot / capped(now.zoom);
  return atOne * capped(z1) - (now.band / now.zoom) * z1;
}

function rowNow(row: HTMLElement, zoom: number) {
  const band = (row.firstElementChild as HTMLElement | null)?.getBoundingClientRect();
  const top = row.getBoundingClientRect().top;
  const bandHeight = band?.height ?? 0;
  return { band: bandHeight, textAboveBandFoot: top + bandHeight - rowTextTop(row), zoom };
}

/** Checked again once the chrome has settled: a standing tray steps out of sight for a moment while a key is held
 *  (Shift+1's Shift), so the first measure can miss it. The row only moves down, and only if its text is covered. */
function settle(
  row: HTMLElement,
  canvas: HTMLElement | null,
  viewport: { get: () => { zoom: number; offset: { x: number; y: number } } } | undefined,
  setOffset: (o: { x: number; y: number }) => void,
): void {
  if (!canvas || !viewport || typeof window === 'undefined') return;
  window.setTimeout(() => {
    if (!row.isConnected) return;
    const box = canvas.getBoundingClientRect();
    const shift = clearShift(rowTextTop(row), box.top, topClearance(box));
    if (shift <= 0) return;
    const { zoom, offset } = viewport.get();
    setOffset({ x: offset.x, y: offset.y + shift / zoom });
  }, 400);
}

/** How far, in screen px, to move a section into view (section-comments.md "On the canvas"). A section whose top is
 *  already between the top chrome and the canvas's middle stays, its page's title and labels brought out from under
 *  the chrome if that keeps it above the middle; any other comes to just under the chrome. */
export function sectionShift(
  sectionTop: number,
  textTop: number,
  canvas: Pick<DOMRect, 'top' | 'height'>,
  clearance: number,
): number {
  const least = canvas.top + clearance;
  const middle = canvas.top + canvas.height / 2;
  if (sectionTop < least || sectionTop > middle) return least - sectionTop;
  const uncover = clearShift(textTop, canvas.top, clearance);
  return sectionTop + uncover <= middle ? uncover : 0;
}
