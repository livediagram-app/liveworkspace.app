// Playing a node's entrance on the canvas (docs/specs/030-site/animation.md "The editor and Preview"): the Design
// panel's Play, and every change to its Motion. A redraw plays nothing (canvas-motion.ts keeps each node's state);
// this plays the node once, in every frame that draws it.
import { replayAnimation } from '@livesites/design/site';
import { prefersReducedMotion } from '@liveworkspace/workbench/lib/motion-preference';

/** How long after a change the canvas has drawn it (the section is patched in a layout effect). */
const DRAWN_MS = 60;

/** Plays the node's entrance in every frame drawing it. Returns how many it played. */
export function playOnCanvas(nodeId: string, doc: Document = document): number {
  let played = 0;
  for (const host of doc.querySelectorAll('[data-site-frame]')) {
    const root = host.shadowRoot;
    if (!root) continue;
    for (const el of root.querySelectorAll(`[data-node="${CSS.escape(nodeId)}"]`)) {
      replayAnimation(el);
      played += 1;
    }
  }
  return played;
}

/** Plays it once the change just made is on the canvas. */
export function playAfterEdit(nodeId: string): void {
  // Under reduced motion a change plays nothing; Play still does, as the person asked for it.
  if (prefersReducedMotion()) return;
  setTimeout(() => requestAnimationFrame(() => playOnCanvas(nodeId)), DRAWN_MS);
}
