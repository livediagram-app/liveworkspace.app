'use client';
// Moving the canvas to the site (docs/specs/004-interface-design/site-editor.md "The canvas"): Fit sets the one frame
// across the room between the Pages sidebar and the right panel's lane, and choosing a page brings it to the top. The world's
// transform is `scale(zoom) translate(offset)` about the canvas's centre c, so a world point p sits on screen at
// c + (p + offset - c) * zoom, and the offset that puts p at screen point s is (s - c) / zoom + c - p.
import { useCallback } from 'react';
import type { Breakpoint } from '@livesites/design/site';
import { useOptionalEditorContext } from '@/app/site/[id]/EditorContext';
import { restingRect } from '@liveworkspace/workbench/lib/contents-sidebar';
import { prefersReducedMotion } from '@liveworkspace/workbench/lib/motion-preference';
import { setSiteEditor, siteEditorState } from './site-editor-store';
import {
  furthest,
  heldTop,
  heldZoom,
  offsetForScroll,
  scrollToShow,
  stageOf,
  stepScroll,
  type Stage,
} from './device/device-hold';
import { heldBody, holdState, setHold } from './device/hold-store';
import type { ShownBody } from './device/shown-body';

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

/** The room a selected section's own toolbar needs above the section, in screen px, until the toolbar is drawn to
 *  measure: its height and the gap between it and the section. */
export const SECTION_TOOLBAR_ROOM = 46;
const TOOLBAR_GAP = 6;

/** The room the section toolbar takes above its section, in screen px: measured from the toolbar when it is drawn
 *  (it is drawn at screen size whatever the zoom), else SECTION_TOOLBAR_ROOM. */
export function sectionToolbarRoom(): number {
  if (typeof document === 'undefined') return SECTION_TOOLBAR_ROOM;
  const height =
    document.querySelector<HTMLElement>('[data-section-toolbar]')?.getBoundingClientRect().height ??
    0;
  return height > 0 ? Math.ceil(height) + TOOLBAR_GAP : SECTION_TOOLBAR_ROOM;
}

// The room kept between the frame and the chrome at its sides, in screen px.
const SIDE_GAP = 24;

/** What covers the canvas's sides (site-editor-chrome.md "Layout and Fit"), in screen px from each edge: the docked
 *  Pages sidebar or its rail at the left, the right panel (or the lane an Editor's Fit keeps for it) at the right, each
 *  with the frame's gap; a phone's canvas has neither. */
export function siteSideInsets(canvas: Pick<DOMRect, 'left' | 'right' | 'width'>): {
  left: number;
  right: number;
} {
  if (typeof document === 'undefined' || canvas.width < 640) return { left: 12, right: 12 };
  let left = PAD;
  // The room the Pages sidebar takes at the left; the frame's own gap is what is left of the inset past it.
  let taken = 0;
  const side = document.querySelector<HTMLElement>(
    '[data-site-pages-sidebar], [data-site-pages-rail]',
  );
  if (side) {
    taken = Math.max(0, restingRect(side).right - canvas.left);
    left = Math.max(left, taken + SIDE_GAP);
  }
  let right = PAD;
  const panel = document.querySelector<HTMLElement>('[data-site-right-panel]');
  const lane = document.querySelector<HTMLElement>('[data-site-right-lane]');
  // An Editor's lane, on a wide window, is the panel's room while it is open and none while it is shut (Thomas,
  // 2026-12-29: "when the right sidebar is not open, I want the content centred in the viewport, when its open, fit
  // it between the two"); a panel still sliding away is not counted. Shut, the frame is centred in the room the
  // Pages sidebar leaves (Thomas, 2026-12-29: "I expected the page to be centred in the space"): the same gap at
  // the right as between the sidebar and the frame.
  // With no lane (a Viewer, or an Editor's lane not drawn yet as the editor opens) and no docked panel, the frame is
  // centred the same way, so the lane arriving shut never moves the page.
  if (lane?.dataset.open !== undefined)
    right = Math.max(right, lane.getBoundingClientRect().width + SIDE_GAP);
  else if (!lane && panel && panel.dataset.floating === undefined)
    right = Math.max(right, canvas.right - restingRect(panel).left + SIDE_GAP);
  else right = left - taken;
  // Never so much that nothing is left for the frame.
  const most = canvas.width * 0.7;
  if (left + right > most) {
    const k = most / (left + right);
    left *= k;
    right *= k;
  }
  return { left, right };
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

/** How long a section takes to glide into view, in ms (motion.md: chrome motion settles within 250 ms). */
export const SECTION_GLIDE_MS = 240;

/** The running section glide's frame: a new one (or a fit) takes over from it. */
let glideFrame: number | null = null;

/** Glides the view's offset from `from` to `to`, eased in and out (Thomas, 2026-12-20: "Clicking sections should
 *  always smooth scroll"); at once under reduced motion. Anything else moving the view meanwhile (a wheel, a pan, a
 *  fit) takes over: the glide stops where it is. */
export function glideOffset(
  from: { x: number; y: number },
  to: { x: number; y: number },
  read: () => { x: number; y: number },
  write: (o: { x: number; y: number }) => void,
): void {
  if (glideFrame !== null) cancelAnimationFrame(glideFrame);
  glideFrame = null;
  if (prefersReducedMotion() || (from.x === to.x && from.y === to.y)) {
    write(to);
    return;
  }
  const start = performance.now();
  let last = from;
  const step = (now: number) => {
    const at = read();
    if (at.x !== last.x || at.y !== last.y) {
      glideFrame = null;
      return;
    }
    const t = Math.min(1, (now - start) / SECTION_GLIDE_MS);
    const e = t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
    last = { x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e };
    write(last);
    glideFrame = t < 1 ? requestAnimationFrame(step) : null;
  };
  glideFrame = requestAnimationFrame(step);
}

/** The offset that puts world coordinate `p` at screen coordinate `s`, the canvas's centre at `c`. */
export const offsetFor = (s: number, c: number, zoom: number, p: number): number =>
  (s - c) / zoom + c - p;

type View = { zoom: number; offset: { x: number; y: number } };

/** The view the last Fit left, once it has settled: while the view is still it, the person has not panned or zoomed
 *  since, so a panel opening or shutting may fit again. */
let fitView: View | null = null;
let fitTimer: ReturnType<typeof setTimeout> | null = null;
/** Whether the last Fit kept the person's scroll (a refit after they scrolled): the next refit keeps it too, rather
 *  than jump back to the page's top. A plain Fit (Shift+1, a page opened) clears it. */
let fitKept = false;

/** Whether a refit should keep the person's place down the page: they have scrolled since the last Fit, or it kept
 *  their scroll too. */
export function refitKeepsScroll(now: View): boolean {
  return fitKept || !viewIsFit(now);
}

function noteFit(target: View, viewport: { get: () => View } | undefined): void {
  fitView = target;
  if (fitTimer !== null) clearTimeout(fitTimer);
  // After settle's own nudge (400 ms) and any glide: the view it came to.
  fitTimer = setTimeout(() => {
    fitTimer = null;
    const at = viewport?.get();
    if (at && fitView === target) fitView = { zoom: at.zoom, offset: { ...at.offset } };
  }, 460);
}

/** Whether the zoom is still the one the last Fit chose (nobody has zoomed since; a scroll doesn't count). A panel
 *  opening or shutting fits again while it is (Thomas, 2026-12-29: "only custom zoom stops that not custom scroll"). */
export function zoomIsFit(now: View): boolean {
  const f = fitView;
  if (!f) return false;
  if (fitTimer !== null) return true;
  return Math.abs(now.zoom - f.zoom) < 1e-4;
}

/** Whether the view is still where the last Fit put it (nobody has scrolled or zoomed since). */
export function viewIsFit(now: View): boolean {
  const f = fitView;
  if (!f) return false;
  if (fitTimer !== null) return true;
  return (
    Math.abs(now.zoom - f.zoom) < 1e-4 &&
    Math.abs(now.offset.x - f.offset.x) < 1 &&
    Math.abs(now.offset.y - f.offset.y) < 1
  );
}

/** Where the page is being scrolled to through a held device, for a gliding Fit that lands on the way (a press selects,
 *  and the Design panel opening fits the frame again): it keeps the place the press asked for. A Fit asked for plainly
 *  goes to the page's start as ever. */
let aim: { scroll: number; until: number } | null = null;
const AIM_MS = 450;
const aimedScroll = (): number | null => (aim && Date.now() < aim.until ? aim.scroll : null);

/** The body and the page as they stand, for a view that holds a device; null for Custom and a phone's own editor. */
export function heldStage(canvas: { width: number; height: number }, view: View) {
  const body = heldBody();
  if (!body) return null;
  const { clearance, pageHeight } = holdState();
  return { body, stage: stageOf({ view, canvas, clearance, body, pageHeight }) };
}

/** Where a Fit puts a held device: the whole body in the room beside the sidebars, its screen under the line. */
function heldFit(
  body: ShownBody,
  rect: DOMRect,
  rowLeft: number,
  was: View | undefined,
  keepScroll: boolean,
  onTheWay: boolean,
): View {
  const clearance = topClearance(rect);
  const side = siteSideInsets(rect);
  const room = rect.width - side.left - side.right;
  const before = was && heldStage(rect, was);
  setHold({ clearance });
  const zoom = heldZoom({ body, roomWidth: room, canvasHeight: rect.height, clearance });
  const scroll =
    (onTheWay ? aimedScroll() : null) ?? (keepScroll && before ? before.stage.scroll : 0);
  const width = (body.reach.left + body.size.width + body.reach.right) * zoom;
  return {
    zoom,
    offset: {
      x: offsetFor(
        side.left + (room - width) / 2 + body.reach.left * zoom,
        rect.width / 2,
        zoom,
        rowLeft,
      ),
      y: offsetForScroll(scroll, heldTop(zoom, clearance, body.reach.top), zoom, rect.height),
    },
  };
}

let viewFrame: number | null = null;

/** Glides zoom and offset together to a fit, eased (SECTION_GLIDE_MS); at once under reduced motion. A wheel, a pan
 *  or another fit meanwhile takes over. */
function glideView(
  from: View,
  to: View,
  read: () => View,
  setZoom: (z: number) => void,
  setOffset: (o: { x: number; y: number }) => void,
): void {
  if (viewFrame !== null) cancelAnimationFrame(viewFrame);
  viewFrame = null;
  // A glide still running (a press bringing something on screen) hands over: two at once would each take the other's
  // step for the person's own and both stop.
  if (glideFrame !== null) cancelAnimationFrame(glideFrame);
  glideFrame = null;
  if (prefersReducedMotion()) {
    setZoom(to.zoom);
    setOffset(to.offset);
    return;
  }
  const start = performance.now();
  let last = from;
  const step = (now: number) => {
    const at = read();
    if (at.zoom !== last.zoom || at.offset.x !== last.offset.x || at.offset.y !== last.offset.y) {
      viewFrame = null;
      return;
    }
    const t = Math.min(1, (now - start) / SECTION_GLIDE_MS);
    const e = t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
    last = {
      zoom: from.zoom + (to.zoom - from.zoom) * e,
      offset: {
        x: from.offset.x + (to.offset.x - from.offset.x) * e,
        y: from.offset.y + (to.offset.y - from.offset.y) * e,
      },
    };
    setZoom(last.zoom);
    setOffset(last.offset);
    last = read();
    viewFrame = t < 1 ? requestAnimationFrame(step) : null;
  };
  viewFrame = requestAnimationFrame(step);
}

export function useSiteView() {
  const ctx = useOptionalEditorContext();
  const main = ctx?.canvasMainRef;
  const setZoom = ctx?.setViewportZoom;
  const setOffset = ctx?.setViewportOffset;
  const viewport = ctx?.viewport;
  /** The page's frame across the room beside the sidebars, at no more than 100%. */
  const fit = useCallback(
    (pageId?: string | null, smooth = false, keepScroll = false) => {
      const row = rowOf(pageId);
      const rect = main?.current?.getBoundingClientRect();
      if (!row || !rect || !setZoom || !setOffset) return;
      const body = heldBody();
      if (body) {
        const to = heldFit(body, rect, row.offsetLeft, viewport?.get(), keepScroll, smooth);
        if (smooth && viewport) glideView(viewport.get(), to, viewport.get, setZoom, setOffset);
        else {
          setZoom(to.zoom);
          setOffset(to.offset);
        }
        fitKept = keepScroll;
        noteFit(to, viewport);
        if (!siteEditorState().placed) setSiteEditor({ placed: true });
        if (!keepScroll) settleHeld(body, main?.current ?? null, viewport, setOffset);
        return;
      }
      const width = row.offsetWidth;
      const side = siteSideInsets(rect);
      const room = rect.width - side.left - side.right;
      const zoom = Math.max(0.08, Math.min(1, room / width));
      const now = rowNow(row, viewport?.get().zoom ?? zoom);
      // The row's top at TOP, then lower if its text would sit under the top chrome.
      const textTop = rect.top + TOP - textAboveAt(now, zoom);
      const top = TOP + clearShift(textTop, rect.top, topClearance(rect));
      // Kept scroll: the point of the page now at TOP stays at TOP at the new zoom, so the person keeps their place.
      const was = viewport?.get();
      const c = rect.height / 2;
      const to = {
        x: offsetFor(side.left + (room - width * zoom) / 2, rect.width / 2, zoom, row.offsetLeft),
        y:
          keepScroll && was
            ? (TOP - c) / zoom + c - ((TOP - c) / was.zoom + c - was.offset.y)
            : offsetFor(top, c, zoom, row.offsetTop),
      };
      if (smooth && viewport)
        glideView(viewport.get(), { zoom, offset: to }, viewport.get, setZoom, setOffset);
      else {
        setZoom(zoom);
        setOffset(to);
      }
      fitKept = keepScroll;
      noteFit({ zoom, offset: to }, viewport);
      // The frame is where it belongs: shown from now on (it was drawn unseen until the first Fit).
      if (!siteEditorState().placed) setSiteEditor({ placed: true });
      if (!keepScroll) settle(row, main?.current ?? null, viewport, setOffset);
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
      const body = heldBody();
      if (body) {
        const clearance = topClearance(rect);
        setHold({ clearance });
        const held = heldTop(zoom, clearance, body.reach.top);
        setOffset({ x: offset.x, y: offsetForScroll(0, held, zoom, rect.height) });
        settleHeld(body, main?.current ?? null, viewport, setOffset);
        return;
      }
      const textTop = rect.top + TOP - textAboveAt(rowNow(row, zoom), zoom);
      const top = TOP + clearShift(textTop, rect.top, topClearance(rect));
      setOffset({ x: offset.x, y: offsetFor(top, rect.height / 2, zoom, row.offsetTop) });
      settle(row, main?.current ?? null, viewport, setOffset);
    },
    [main, setOffset, viewport],
  );
  /** A section brought into view, the zoom kept (docs/specs/030-site/section-comments.md "On the canvas"): its top
   *  near the canvas's top in the frame named, and that frame across the canvas when it is off to a side. Without a
   *  section (a detached thread), the page's row at the top. Again a moment later, after a tab's first framing.
   *  `selected` is for a section that has been selected, whose toolbar sits above it: the section then comes to
   *  below the top chrome by the toolbar's own height too, so the toolbar is clear of the chrome as well. */
  const section = useCallback(
    (pageId: string, sectionId: string | null, frame: Breakpoint, selected = false) => {
      const place = () => {
        const rect = main?.current?.getBoundingClientRect();
        if (!rect || !setOffset || !viewport) return;
        const row = rowOf(pageId);
        const host =
          row?.querySelector<HTMLElement>(`[data-site-frame="${frame}"]`) ??
          row?.querySelector<HTMLElement>('[data-site-frame]') ??
          null;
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
        const room = selected && sectionId ? sectionToolbarRoom() : 0;
        const held = heldStage(rect, { zoom, offset });
        const dy = held
          ? sectionDown(held, target ? box.top - rect.top : held.stage.page.top, zoom, room)
          : row
            ? sectionShift(box.top, rowTextTop(row), rect, clear, room) / zoom
            : 0;
        let dx = 0;
        const side = siteSideInsets(rect);
        const roomLeft = rect.left + side.left;
        const roomRight = rect.right - side.right;
        if (frameBox.left < roomLeft - 1 || frameBox.right > roomRight + 1) {
          const room = roomRight - roomLeft - frameBox.width;
          const left = room > 0 ? roomLeft + room / 2 : roomLeft;
          dx = (left - frameBox.left) / zoom;
        }
        const to = { x: offset.x + dx, y: offset.y + dy };
        glideOffset(offset, to, () => viewport.get().offset, setOffset);
      };
      place();
      window.setTimeout(place, 450);
    },
    [main, setOffset, viewport],
  );
  /** The page scrolled through the held device to `scroll`, gliding; nothing without one. */
  const scrollTo = useCallback(
    (next: (held: { body: ShownBody; stage: Stage }) => number | null) => {
      const rect = main?.current?.getBoundingClientRect();
      if (!rect || !setOffset || !viewport) return;
      const { zoom, offset } = viewport.get();
      const held = heldStage(rect, { zoom, offset });
      const scroll = held && next(held);
      if (!held || scroll === null) return;
      aim = { scroll, until: Date.now() + AIM_MS };
      const y = offsetForScroll(scroll, held.stage.held, zoom, rect.height);
      glideOffset(offset, { x: offset.x, y }, () => viewport.get().offset, setOffset);
    },
    [main, setOffset, viewport],
  );
  /** What was pressed `at` page px down, outside the device's screen, brought onto it (device-preview.md "Pressing the
   *  dimmed page"); what is on it already stays. */
  const reveal = useCallback(
    (box: { top: number; height: number }, at: number) =>
      scrollTo(({ body, stage }) => scrollToShow(box, at, stage, body.size.height)),
    [scrollTo],
  );
  /** One screenful on or back. */
  const step = useCallback(
    (by: 1 | -1) =>
      // From where a step still gliding will land, so two quick presses are two screens.
      scrollTo(({ body, stage }) =>
        stepScroll(
          { most: stage.most, scroll: aimedScroll() ?? stage.scroll },
          body.size.height,
          by,
        ),
      ),
    [scrollTo],
  );
  return { fit, focus, section, reveal, step };
}

/** How far down, in world px, to move the page so that a section whose top is `top` down the canvas comes onto the held
 *  screen: one in the screen's upper half stays, any other comes to its top, less the room its toolbar takes. */
function sectionDown(
  { body, stage }: { body: ShownBody; stage: Stage },
  top: number,
  zoom: number,
  toolbar: number,
): number {
  const at = (top - stage.page.top) / zoom;
  // At the page's very top the toolbar stands over the body, and the page is at its start.
  const room = at < 1 ? 0 : toolbar / zoom;
  const { scroll, seen } = stage;
  const wanted = at - room >= scroll - 1 && at <= scroll + seen / 2 ? scroll : at - room;
  const to = Math.max(0, Math.min(furthest(stage, body.size.height), wanted));
  aim = { scroll: to, until: Date.now() + AIM_MS };
  return (stage.held - to * zoom - stage.page.top) / zoom;
}

/** A Fit's second look at a held device, once the chrome has settled (settle): a tray that came back after the first
 *  measure takes the body down with the page, if the page is still at its start. */
function settleHeld(
  body: ShownBody,
  canvas: HTMLElement | null,
  viewport: { get: () => View } | undefined,
  setOffset: (o: { x: number; y: number }) => void,
): void {
  if (!canvas || !viewport || typeof window === 'undefined') return;
  window.setTimeout(() => {
    if (viewFrame !== null || heldBody() !== body) return;
    const rect = canvas.getBoundingClientRect();
    const clearance = topClearance(rect);
    if (clearance <= holdState().clearance) return;
    const { zoom, offset } = viewport.get();
    const scroll = heldStage(rect, { zoom, offset })?.stage.scroll ?? 0;
    setHold({ clearance });
    if (scroll > 1) return;
    const held = heldTop(zoom, clearance, body.reach.top);
    setOffset({ x: offset.x, y: offsetForScroll(0, held, zoom, rect.height) });
  }, 400);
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
    // A Fit gliding meanwhile (the right panel opening just after the editor opened) settles itself when it ends;
    // moving the view now would stop its glide part way, the frame left half zoomed under the panel.
    if (viewFrame !== null) return;
    const box = canvas.getBoundingClientRect();
    const shift = clearShift(rowTextTop(row), box.top, topClearance(box));
    if (shift <= 0) return;
    const { zoom, offset } = viewport.get();
    setOffset({ x: offset.x, y: offset.y + shift / zoom });
  }, 400);
}

/** How far, in screen px, to move a section into view (section-comments.md "On the canvas"). A section whose top is
 *  already between the top chrome and the canvas's middle stays, its page's title and labels brought out from under
 *  the chrome if that keeps it above the middle; any other comes to just under the chrome. `toolbar` is the room a
 *  selected section's toolbar takes above it (sectionToolbarRoom): the section's top then stays that far below the
 *  chrome as well, so the toolbar above it never sits under the chrome. */
export function sectionShift(
  sectionTop: number,
  textTop: number,
  canvas: Pick<DOMRect, 'top' | 'height'>,
  clearance: number,
  toolbar = 0,
): number {
  const least = canvas.top + clearance + toolbar;
  const middle = canvas.top + canvas.height / 2;
  if (sectionTop < least || sectionTop > middle) return least - sectionTop;
  const uncover = clearShift(textTop, canvas.top, clearance);
  return sectionTop + uncover <= middle ? uncover : 0;
}
