// What the Preview draws (docs/specs/004-interface-design/device-preview.md "Preview"): the device the editor shows,
// the same body round the same screen, the whole of it in the window and never enlarged; or the page across the full
// window. Custom has no body: its width, centred, while the window holds it. A phone's own window has no body either,
// the page its whole width. Pure.
import type { Breakpoint } from '@livesites/design/site';
import {
  CUSTOM_DEVICE,
  breakpointOfWidth,
  defaultFrameFor,
  frameBreakpoint,
  frameSize,
  type FrameDevice,
} from '../devices';
import { shownBody, type ShownBody } from '../device/shown-body';

/** Round the body in the window, in screen px; the foot clears the Preview's bar, and the day's strip over it. */
export const PREVIEW_ROOM = { side: 24, top: 24, bottom: 64, bottomWithDay: 116 } as const;

export type PreviewView = {
  /** The page's own size in CSS px, under the body's strip; null where it takes the window's. */
  width: number | null;
  height: number | null;
  /** Screen px to one of the page's. */
  scale: number;
  body: ShownBody | null;
  /** The breakpoint the page is laid out at, which the bar marks. */
  shown: Breakpoint;
};

const wholeWindow = (width: number, fallback: Breakpoint): PreviewView => ({
  width: null,
  height: null,
  scale: 1,
  body: null,
  shown: width > 0 ? breakpointOfWidth(width) : fallback,
});

export function previewView(input: {
  frame: FrameDevice;
  /** Full Window: the page alone, as wide as the window. */
  full: boolean;
  /** The Preview is open on a phone. */
  phone: boolean;
  /** 0 by 0 until it is measured, when it holds everything. */
  window: { width: number; height: number };
  /** Room kept under the body: more while the day shown has its own strip over the bar. */
  foot?: number;
}): PreviewView {
  const { frame, full, phone, window: w, foot = PREVIEW_ROOM.bottom } = input;
  if (full) return wholeWindow(w.width, 'desktop');
  const size = frameSize(frame);
  const shown = breakpointOfWidth(size.width);
  const body = phone ? null : shownBody(frame);
  if (!body)
    return w.width > 0 && size.width >= w.width
      ? wholeWindow(w.width, shown)
      : { width: size.width, height: null, scale: 1, body: null, shown };
  const { reach } = body;
  const width = reach.left + size.width + reach.right;
  const height = reach.top + size.height + reach.bottom;
  const scale =
    w.width > 0 && w.height > 0
      ? Math.max(
          0.05,
          Math.min(
            1,
            (w.width - 2 * PREVIEW_ROOM.side) / width,
            (w.height - PREVIEW_ROOM.top - foot) / height,
          ),
        )
      : 1;
  return { width: size.width, height: body.view, scale, body, shown };
}

/** The device a press on the bar's Desktop, Tablet or Phone shows: the one picked in the editor while it is laid out
 *  there, else that breakpoint's default. */
export const previewFrameFor = (bp: Breakpoint, picked: FrameDevice): FrameDevice =>
  frameBreakpoint(picked) === bp ? picked : defaultFrameFor(bp, picked);

/** Whether the bar offers `bp`: with a body always, as it is scaled to the window; on a phone, only what its window
 *  is laid out at. */
export const previewOffers = (
  bp: Breakpoint,
  picked: FrameDevice,
  window: { width: number; height: number },
  phone: boolean,
): boolean => {
  const frame = previewFrameFor(bp, picked);
  if (!phone && frame.device !== CUSTOM_DEVICE) return true;
  return previewView({ frame, full: false, phone, window }).shown === bp;
};
