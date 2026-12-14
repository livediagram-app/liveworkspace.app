'use client';

// The Explorer's first load fans in, once a page session (one-explorer.md "The first load fans in", Work Tracker
// 1830): the first view it opens on marks its root `data-fan-in` as its content first draws, and explorer.css gives
// the marked pieces liveplanner's header entrance, staggered by the shared `.stagger-enter` / `.stagger-children`.
// Nothing fans in after: another view, a folder, Back, a sort or filter, a list read again, items arriving later.
//
// The mark goes on the DOM, never through React state, so it costs no render; it comes off once the cascade has landed
// (with room for a first frame that comes late), so pieces mounted after that (the next page, a scroll, a widget
// added) have no animation to start.

import { prefersReducedMotion } from '@liveworkspace/ui';
import { useLayoutEffect, useRef, type CSSProperties, type RefObject } from 'react';

export const FAN_IN_ATTR = 'data-fan-in';

// How long the view stays marked: the whole cascade (at most the 250 ms ceiling) and a late first frame.
export const FAN_IN_MS = 600;

// One page session: the module lives as long as the page does, so leaving the Explorer for an item and coming back
// through the host's router plays nothing, and a reload starts again.
const session: {
  // The view the Explorer first opened on (its path), and whether the fan-in is used up.
  firstView: string | null;
  spent: boolean;
  // The element fanning in now: until its mark comes off, a second run of its effect (React's Strict Mode runs each
  // effect twice in development) marks it again rather than finding the fan-in spent.
  playing: Element | null;
} = { firstView: null, spent: false, playing: null };

/**
 * Called as the Explorer draws each view (its path): the first names the view that may fan in; any other uses the
 * fan-in up, so a folder opened, a tab switched or Back before the first list arrived never plays it. Safe in render:
 * it only ever moves one way.
 */
export function noteExplorerView(path: string): void {
  if (session.firstView === null) session.firstView = path;
  else if (session.firstView !== path) spend();
}

function spend(): void {
  session.spent = true;
  // A move within the cascade's window: what the view shows next is simply there.
  session.playing?.removeAttribute(FAN_IN_ATTR);
  session.playing = null;
}

/**
 * Marks `ref`'s element `data-fan-in` for FAN_IN_MS the first time `ready` is true in the page session (the view's
 * content drawn, not its placeholders). Under reduced motion it uses the fan-in up and marks nothing.
 */
export function useFirstLoadFanIn(ref: RefObject<HTMLElement | null>, ready: boolean): void {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!ready || !el) return;
    if (session.spent && session.playing !== el) return;
    session.spent = true;
    if (prefersReducedMotion()) return;
    session.playing = el;
    el.setAttribute(FAN_IN_ATTR, '');
    const done = window.setTimeout(() => {
      el.removeAttribute(FAN_IN_ATTR);
      if (session.playing === el) session.playing = null;
    }, FAN_IN_MS);
    return () => {
      window.clearTimeout(done);
      el.removeAttribute(FAN_IN_ATTR);
    };
  }, [ref, ready]);
}

/**
 * Uses the fan-in up when `key` changes: a layout switch, a sort or a filter within the cascade's window redraws the
 * same view's list, which would otherwise fan in again under the mark. The first value (and Strict Mode's second run of
 * the effect with it) changes nothing.
 */
export function useEndFanInOnChange(key: string): void {
  const seen = useRef(key);
  // Before the browser paints, so the redrawn list never starts the entrance it would then drop.
  useLayoutEffect(() => {
    if (seen.current === key) return;
    seen.current = key;
    spend();
  }, [key]);
}

/** Tests: a fresh page session. */
export function resetFirstLoadForTests(): void {
  session.firstView = null;
  session.spent = false;
  session.playing = null;
}

/** A fanning piece's place in its cascade (`--stagger-i`, read by the shared `.stagger-enter`). */
export function fanIndex(i: number): CSSProperties {
  return { ['--stagger-i' as string]: i };
}

/** The 25 ms beat a Dashboard's widgets fan in on (liveplanner's board header), set on the Dashboard's root. */
export const DASHBOARD_FAN: CSSProperties = { ['--motion-cascade-step' as string]: '25ms' };
