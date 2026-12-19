'use client';

import { useLayoutEffect, useRef, useState } from 'react';

// Tools opened straight at a tool (its pinned button, or a tool asked open from elsewhere) shows at that tool's final
// size from its first frame (liveworkspace/docs/specs/004-index/footer-tools-menu.md "Opens at its final size", Work
// Tracker 1959: Layers and Tidy "open large and then shrink"). A tool whose body is still arriving (its code loading
// behind a skeleton, or an editor-drawn view whose slot its editor has not filled yet) would otherwise draw at the
// skeleton's size and then snap to its own: so Tools stays open but out of sight until the body has drawn, at most
// TOOL_REVEAL_MAX_MS, then shows at once. Past the wait (a slow network) the skeleton shows, as before.

/** The longest Tools waits out of sight for a tool's body: React holds a lazy body's reveal 300 ms after its
 *  fallback, so this leaves room for that and a chunk already fetched, and no more. */
export const TOOL_REVEAL_MAX_MS = 600;

/** Whether the tool view under `root` is still drawing its body: a skeleton (every one carries `aria-busy`), or an
 *  editor-drawn view's slot (`ToolViewSlot`) still empty. */
export function toolViewLoading(root: ParentNode): boolean {
  return (
    root.querySelector('[data-tools-view] [aria-busy="true"]') !== null ||
    root.querySelector('[data-tools-view] [data-tool-view-slot]:empty') !== null
  );
}

/**
 * Whether Tools is held out of sight: from the render it opens straight at a tool (`viewKey` set as `open` turns on)
 * until the tool's body under `root` has drawn. Opened on its list, nothing is held. Once shown, focus goes to the
 * tool's `data-tool-initial-focus` control, else the band's back button (the focus the tool's opening could not give
 * while it was out of sight).
 */
export function useToolReveal(
  open: boolean,
  viewKey: string | null,
  root: HTMLElement | null,
): boolean {
  const [held, setHeld] = useState(false);
  // Adjusted as it renders, so the first frame of the opening is already held.
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    setHeld(open && viewKey !== null);
  }
  useLayoutEffect(() => {
    if (!held || !root) return;
    const release = () => setHeld(false);
    if (!toolViewLoading(root)) return release();
    const watch =
      typeof MutationObserver === 'undefined'
        ? null
        : new MutationObserver(() => {
            if (!toolViewLoading(root)) release();
          });
    watch?.observe(root, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['aria-busy'],
    });
    const timer = setTimeout(release, TOOL_REVEAL_MAX_MS);
    return () => {
      watch?.disconnect();
      clearTimeout(timer);
    };
  }, [held, root]);
  // Shown after a hold: focus in, unless the tool already took it.
  const wasHeld = useRef(false);
  useLayoutEffect(() => {
    if (held) {
      wasHeld.current = true;
      return;
    }
    if (!wasHeld.current) return;
    wasHeld.current = false;
    if (!root || root.contains(document.activeElement)) return;
    // The control the tool would have focused as it drew (marked `data-tool-initial-focus`; a focus taken while the
    // body was out of sight did not hold), else the band's back button.
    const initial = root.querySelector<HTMLElement>('[data-tools-view] [data-tool-initial-focus]');
    const target = initial ?? root.querySelector<HTMLElement>('[data-dialog-hero-back]');
    target?.focus({ preventScroll: true });
    if (initial instanceof HTMLInputElement) initial.select();
  }, [held, root]);
  return held;
}
