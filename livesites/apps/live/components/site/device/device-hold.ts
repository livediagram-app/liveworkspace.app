// Where the device is held on the canvas, and the page under it (docs/specs/004-interface-design/device-preview.md
// "The device stays, the page moves"). The screen's top keeps one height on the canvas and the page slides through it,
// from where it rests under the camera's strip, so how far it has slid IS how far a visitor has scrolled. At the page's start and end the page stops moving
// through and takes the body with it: a sticky box's own rule. Everything is worked out from the view each time and
// nothing is remembered, so the body can't fall out of step with the page. Pure.
import type { ShownBody } from './shown-body';

/** World layout: the page's top is this far down the canvas's world, on every device, so another person's cursor and
 *  a comment's pin land on the same place whichever device each person shows. */
export const LABEL_BAND = 40;

/** The room kept above the body, in screen px: the page's line, and a section's toolbar over the page's very top. */
export const HEADROOM = 56;
/** The room kept under the body, in screen px: clear of the corner cluster and the stepper, which stand 61 px up, so
 *  neither ever covers a corner of the screen. A monitor's stand comes down between them. */
export const FOOTROOM = 72;
export const STAND_FOOTROOM = 20;

export type HoldView = { zoom: number; offset: { x: number; y: number } };
/** What the hold asks of a body. */
type Held = Pick<ShownBody, 'reach' | 'edge' | 'size' | 'strip' | 'view'>;

/** The lowest the screen's foot may stand with the whole of the body in view, in screen px down the canvas. */
const lowestInView = ({ reach, edge }: Held, zoom: number, canvasHeight: number): number =>
  canvasHeight - Math.max(FOOTROOM + edge * zoom, STAND_FOOTROOM + reach.bottom * zoom);

export type HoldInput = {
  view: HoldView;
  /** The canvas's size on screen. */
  canvas: { width: number; height: number };
  /** How far down the canvas the top chrome reaches. */
  clearance: number;
  body: Held;
  /** The page's height, in page px. */
  pageHeight: number;
};

/** Where the held screen's top stands on the canvas at `zoom`: under the chrome, the line and the body's top edge. */
export const heldTop = (zoom: number, clearance: number, reachTop: number): number =>
  Math.round(clearance + HEADROOM + reachTop * zoom);

/** The zoom that shows the whole body in the room there is, never past 100%. */
export function heldZoom(input: {
  body: Held;
  roomWidth: number;
  canvasHeight: number;
  clearance: number;
}): number {
  const { reach, edge, size } = input.body;
  const width = reach.left + size.width + reach.right;
  const height = reach.top + size.height;
  const room = input.canvasHeight - input.clearance - HEADROOM;
  return Math.max(
    0.08,
    Math.min(
      1,
      input.roomWidth / width,
      (room - FOOTROOM) / (height + edge),
      (room - STAND_FOOTROOM) / (height + reach.bottom),
    ),
  );
}

export type Stage = {
  /** The page on the canvas, in screen px from its top left. */
  page: { left: number; top: number; bottom: number };
  /** The screen's top on the canvas: the body's, less its own edge. */
  screenTop: number;
  /** Where the page's top rests at its start: the strip's foot in the held screen, or its top where it has none. */
  start: number;
  /** How far the page has slid from its start, in page px, and the furthest it goes. */
  scroll: number;
  most: number;
  /** How much of the page under the strip shows on the canvas, in page px: less than all of the device's view on a body
   *  zoomed past the canvas. */
  seen: number;
  /** The strip, in page px: as much of the page again shows in it once the page has slid. */
  strip: number;
  /** The highest the page's foot may be brought, on the canvas: the screen's own foot, or the canvas's when the body
   *  runs past it. */
  lowestFoot: number;
};

/** The page and the body as `view` shows them. */
export function stageOf({ view, canvas, clearance, body, pageHeight }: HoldInput): Stage {
  const { zoom, offset } = view;
  const { size, reach, strip, view: shows } = body;
  const x = (p: number) => (p + offset.x - canvas.width / 2) * zoom + canvas.width / 2;
  const y = (p: number) => (p + offset.y - canvas.height / 2) * zoom + canvas.height / 2;
  const tall = Math.max(pageHeight, shows);
  const top = y(LABEL_BAND);
  const bottom = top + tall * zoom;
  const screen = size.height * zoom;
  const held = heldTop(zoom, clearance, reach.top);
  const start = held + strip * zoom;
  const screenTop = Math.max(top - strip * zoom, Math.min(held, bottom - screen));
  const inView = lowestInView(body, zoom, canvas.height);
  return {
    page: { left: x(0), top, bottom },
    screenTop,
    start,
    scroll: (screenTop - top) / zoom + strip,
    most: tall - shows,
    seen: Math.min(shows, Math.max(shows * 0.2, (inView - start) / zoom)),
    strip,
    lowestFoot: Math.min(held + screen, inView),
  };
}

/** Where the page's top rests on the canvas at its start: under the strip of the screen as it is held. */
export const startTop = (
  body: Pick<ShownBody, 'reach' | 'strip'>,
  zoom: number,
  clearance: number,
): number => heldTop(zoom, clearance, body.reach.top) + body.strip * zoom;

/** The world offset that puts the page `scroll` px past `start`, where its top rests (Stage.start). */
export const offsetForScroll = (
  scroll: number,
  start: number,
  zoom: number,
  canvasHeight: number,
): number => (start - scroll * zoom - canvasHeight / 2) / zoom + canvasHeight / 2 - LABEL_BAND;

/** The furthest the page may be scrolled with the last of it in view, `shows` being the body's view. */
export const furthest = (stage: Pick<Stage, 'most' | 'seen'>, shows: number): number =>
  stage.most + shows - stage.seen;

/** Room kept round something brought on screen, in page px. */
const REVEAL_ROOM = 24;

/** How far to scroll so that `box`, pressed `at` px down the page, is on the screen: null when the press was on it
 *  already, the strip included. What fits comes wholly on under the strip, by the shortest way; what is taller than
 *  the device shows comes on where it was pressed. */
export function scrollToShow(
  box: { top: number; height: number },
  at: number,
  stage: Pick<Stage, 'scroll' | 'most' | 'seen' | 'strip'>,
  shows: number,
): number | null {
  const { scroll, seen, strip } = stage;
  if (at >= scroll - strip && at <= scroll + seen) return null;
  const last = furthest(stage, shows);
  const keep = (s: number) => Math.max(0, Math.min(last, s));
  const foot = box.top + box.height;
  if (box.height + 2 * REVEAL_ROOM <= seen)
    return keep(at < scroll ? box.top - REVEAL_ROOM : foot + REVEAL_ROOM - seen);
  return keep(Math.max(box.top, Math.min(at - seen / 2, foot - seen)));
}

/** Which screenful of the page shows, from 0, and how many there are. */
export function screenful(
  stage: Pick<Stage, 'scroll' | 'most'>,
  shows: number,
): { at: number; of: number } {
  const of = Math.max(1, Math.ceil((stage.most + shows - 1) / shows));
  if (stage.scroll >= stage.most - 1) return { at: of - 1, of };
  return { at: Math.min(of - 2, Math.max(0, Math.round(stage.scroll / shows))), of };
}

/** The scroll one screenful on (`by` 1) or back (-1): onto a whole screenful first when between two. */
export function stepScroll(
  stage: Pick<Stage, 'scroll' | 'most'>,
  shows: number,
  by: 1 | -1,
): number {
  const at = stage.scroll / shows;
  const next = by === 1 ? Math.floor(at + 0.02) + 1 : Math.ceil(at - 0.02) - 1;
  return Math.max(0, Math.min(stage.most, next * shows));
}

/** The parts of the page on the canvas to dim, top to bottom, in screen px: all of it less the selected section. The
 *  body's outline is cut out of each where it is drawn. */
export function dimStrips(
  page: { top: number; bottom: number },
  canvasHeight: number,
  selected: { top: number; bottom: number } | null,
): { top: number; height: number }[] {
  const from = Math.max(0, page.top);
  const to = Math.min(canvasHeight, page.bottom);
  const parts = selected
    ? [
        [from, Math.min(to, selected.top)],
        [Math.max(from, selected.bottom), to],
      ]
    : [[from, to]];
  return parts.filter(([a, b]) => b! - a! > 0.5).map(([a, b]) => ({ top: a!, height: b! - a! }));
}

/** Whether `box`, in page px, reaches under the camera, in the screen's, with the screen's top `scroll` px down the
 *  page: less than none while the page is still under the strip. */
export const underCamera = (
  box: { top: number; left: number; width: number; height: number },
  camera: { x: number; y: number; width: number; height: number },
  scroll: number,
): boolean =>
  box.left < camera.x + camera.width &&
  box.left + box.width > camera.x &&
  box.top < camera.y + scroll + camera.height &&
  box.top + box.height > camera.y + scroll;
