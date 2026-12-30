'use client';

// Where the Tab Style popover sits (liveworkspace/docs/specs/011-workbench/tab-style.md "Placement"): hanging from the
// product's opener when it names one and it is on screen (its top just under it, its right edge on the opener's), else
// rising from the cluster's Theme & canvas button (its bottom just above the button, its right edge on the cluster's,
// keeping as much of the work as it can in view, and growing no higher than just under the top chrome). Null with neither on screen, or on a phone (below 640 px), where it
// stays a dialog.
import { use, useLayoutEffect, useState } from 'react';
import { browser } from 'react-dom';

/** The gap between the popover and what it hangs from. */
const ANCHOR_GAP_PX = 8;
/** Below this width the dialog is a bottom sheet. */
const PHONE_MAX_PX = 640;
/** The popover never meets the window's right edge. */
const EDGE_MIN_PX = 8;
/** The least height the rising popover keeps under the top chrome; with less room it may rise over the chrome. */
const MIN_ROOM_PX = 440;
/** How close to the window's top the rising popover may grow when the chrome leaves it too little room. */
const TOP_MIN_PX = 16;
/** The top chrome the rising popover stays under: the palette strip, the menu box and the corner card. */
const TOP_CHROME =
  '[data-region=palette], [data-toolbar-menu], [data-corner-row], [data-corner-actions]';

// `arrow`: how far in from the popover's right edge the middle of what it hangs from is, for the arrow that points
// at it, as the cluster's other popovers (Tidy Up, Layers) point at their buttons. `ceiling` (rising only): how far
// from the window's top the popover may grow, under the top chrome.
export type TabStyleAnchor =
  | { right: number; top: number; arrow: number }
  | { right: number; bottom: number; arrow: number; ceiling: number };

/** How far from the window's top the rising popover may grow: 8 px under the lowest top chrome, unless that leaves it
 *  under MIN_ROOM_PX above `bottom`, when it keeps TOP_MIN_PX. */
function chromeCeiling(bottom: number): number {
  let chrome = 0;
  for (const el of document.querySelectorAll<HTMLElement>(TOP_CHROME)) {
    const box = el.getBoundingClientRect();
    // Only a bar along the top: a flyout or a hidden card never counts.
    if (box.width === 0 || box.height === 0 || box.bottom > window.innerHeight / 3) continue;
    chrome = Math.max(chrome, box.bottom);
  }
  const ceiling = Math.round(chrome + ANCHOR_GAP_PX);
  if (chrome === 0 || window.innerHeight - bottom - ceiling < MIN_ROOM_PX) return TOP_MIN_PX;
  return Math.max(TOP_MIN_PX, ceiling);
}

/** Where the popover sits now: nothing it hangs from moves once it is open. */
export function tabStyleAnchor(opener?: () => Element | null): TabStyleAnchor | null {
  if (window.innerWidth < PHONE_MAX_PX) return null;
  const from = opener?.()?.getBoundingClientRect();
  if (from && from.width > 0) {
    const right = Math.max(EDGE_MIN_PX, Math.round(window.innerWidth - from.right));
    return {
      right,
      top: Math.round(from.bottom + ANCHOR_GAP_PX),
      arrow: Math.round(window.innerWidth - right - (from.left + from.width / 2)),
    };
  }
  const brush = document.querySelector<HTMLElement>('[data-tour-id="canvas-theme"]');
  const box = brush?.getBoundingClientRect();
  if (!box || box.width === 0) return null;
  // The cluster's right edge (the zoom controls end it), else the brush's own.
  const cluster = document
    .querySelector<HTMLElement>('[data-zoom-cluster]')
    ?.getBoundingClientRect();
  const edge = cluster && cluster.width > 0 ? Math.max(cluster.right, box.right) : box.right;
  const right = Math.max(EDGE_MIN_PX, Math.round(window.innerWidth - edge));
  const bottom = Math.round(window.innerHeight - box.top + ANCHOR_GAP_PX);
  return {
    right,
    bottom,
    arrow: Math.round(window.innerWidth - right - (box.left + box.width / 2)),
    ceiling: chromeCeiling(bottom),
  };
}

/** The popover's place as the dialog opens, in the browser only (use(browser())). */
export function useTabStyleAnchor(opener?: () => Element | null): TabStyleAnchor | null {
  use(browser());
  const [anchor, setAnchor] = useState(() => tabStyleAnchor(opener));
  // Again before the first paint: what opened it may have moved the button in the same render (livesites' cluster
  // takes the room of the sidebar that Style closes), which the read above came too early for.
  const [readOpener] = useState(() => opener);
  useLayoutEffect(() => {
    const rest = tabStyleAnchor(readOpener);
    // oxlint-disable-next-line react/set-state-in-effect -- measured off the button once the render that moved it lands
    setAnchor((was) => (JSON.stringify(was) === JSON.stringify(rest) ? was : rest));
  }, [readOpener]);
  return anchor;
}
