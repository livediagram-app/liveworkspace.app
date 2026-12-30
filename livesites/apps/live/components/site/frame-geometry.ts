// A drawn frame's own measures (docs/specs/004-interface-design/site-editor.md "The canvas"): its host on the canvas, and
// what is in its shadow root in frame px, whatever the zoom. The section toolbar, an item's controls and the comment
// pins are placed from these.
import type { Breakpoint } from '@livesites/design/site';

export type Box = { top: number; left: number; width: number; height: number };

/** The element drawing `pageId` at `frame`, or null when it is not on the canvas. */
export const frameHost = (pageId: string, frame: Breakpoint) =>
  document.querySelector<HTMLElement>(
    `[data-site-page="${CSS.escape(pageId)}"] [data-site-frame="${frame}"]`,
  );

/** The frame's host, its shadow root, the scale it is drawn at (`fallback` before it has a width) and a screen box in
 *  frame px. */
export function frameOf(pageId: string, frame: Breakpoint, fallback = 1) {
  const host = frameHost(pageId, frame);
  const root = host?.shadowRoot;
  if (!host || !root) return null;
  const h = host.getBoundingClientRect();
  const scale = h.width / host.offsetWidth || fallback;
  const toFrame = (r: DOMRect): Box => ({
    top: (r.top - h.top) / scale,
    left: (r.left - h.left) / scale,
    width: r.width / scale,
    height: r.height / scale,
  });
  return { host, root, toFrame, scale };
}
