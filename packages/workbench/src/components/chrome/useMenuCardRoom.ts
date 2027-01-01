'use client';

// How much room the top-left menu card has, ending a strip's gap short of the palette strip
// (docs/specs/007-editor/toolbar-layout.md "The tab's name"). A crowded strip moves to the right (useStripCrowded),
// and on a tablet or a narrow window (640 to 1024px) the card steps down to fit what is left (useMenuCardFit). Where
// the strip is centred with room to spare (the usual case) the room is wider than the card and changes nothing.
import { useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { watchEditorViewport } from '../../lib/editor-viewport';
import { STRIP_MENU_GAP_PX } from '../canvas/menu-join';
import type { MenuCardForm } from './menu-card-form';
import { STRIP_CARD, useToolbarBox } from './PaletteTray';

// What stands in the card's row: the strip, or, in a mode with a toolbar of its own in the strip's place (livediagram's
// Draw dock), the least that toolbar needs, which it lays out as an invisible box. The toolbar itself goes by the card's
// width, so measuring that would chase its own tail.
const STRIP_OR_RESERVE = `${STRIP_CARD}, [data-strip-reserve]`;

/** The card's room, in screen px, or null where nothing limits it (no strip in the card's row, or `enabled` off). */
export function useMenuCardRoom(
  card: RefObject<HTMLElement | null>,
  enabled: boolean,
): number | null {
  // Follows the strip as it resizes or moves (watchMove), the crowded flip included.
  const strip = useToolbarBox(STRIP_OR_RESERVE, enabled);
  const [cardBox, setCardBox] = useState<{ left: number; bottom: number } | null>(null);
  // Where the card stands, measured again whenever the strip does (a split moving the editor moves both).
  useLayoutEffect(() => {
    const el = card.current;
    if (!enabled || !el) return;
    const measure = () => {
      const r = el.getBoundingClientRect();
      setCardBox((prev) =>
        prev && prev.left === r.left && prev.bottom === r.bottom
          ? prev
          : { left: r.left, bottom: r.bottom },
      );
    };
    measure();
    // And as the pane takes its place: a strip ended at its gap's right (stripGapAlign) stays where it was while the
    // divider moves the card alone.
    return watchEditorViewport(measure);
  }, [enabled, card, strip]);
  if (!enabled || !strip || !cardBox) return null;
  // Only a strip in the card's row: one lower down never meets it.
  if (strip.top >= cardBox.bottom) return null;
  return Math.max(0, Math.floor(strip.left - STRIP_MENU_GAP_PX - cardBox.left));
}

/** What the box takes on screen in each form, in px (null until measured in that form). */
export type MenuCardFixed = { full: number | null; icon: number | null };

/** The form that fits `room` (null: nothing caps the box): whole while the whole box fits, then the mode switch's icon
 *  alone (livediagram's), then bare (the wordmark gone too). A form not measured yet is tried. Whole wherever the box fits whole: the strip
 *  stays centred there (it goes by the same width). */
export function menuCardFormFor(room: number | null, fixed: MenuCardFixed): MenuCardForm {
  if (room === null) return 'full';
  if (fixed.full === null || room >= fixed.full) return 'full';
  if (fixed.icon === null || room >= fixed.icon) return 'icon';
  return 'bare';
}

/** What dropping the mode switch's name gives back: the name and the gap after it, up to the chip's caret; 0 with no
 *  switch. Read off the whole box, in screen px. */
function switchNameRoom(card: HTMLElement): number {
  const label = card.querySelector<HTMLElement>('[data-switch-label]');
  const caret = label?.nextElementSibling;
  if (!label || !caret) return 0;
  return Math.max(0, caret.getBoundingClientRect().left - label.getBoundingClientRect().left);
}

// Whether a box now `need` wide in its icon form is not the whole box last kept, less its switch's name. 2px for
// rounding.
function wholeIsStale(card: HTMLElement, need: number): boolean {
  const kept = Number(card.dataset.menuNaturalWidth) - Number(card.dataset.menuNameRoom);
  return Math.abs(kept - need) > 2;
}

/** The box's form (menu-card-form.ts) beside the strip. Nothing in the box gives way since the tab's name left it
 *  (Work Tracker 1289), so nothing is capped: the button and the mode switch keep their size whatever the room. The
 *  strip goes by the box's whole width (`data-menu-natural-width`, kept from its last `full` form, read by
 *  menuNaturalRight), so a compact form never moves the strip, and the two never feed back on each other. The box's
 *  owner sets `data-menu-form`. */
export function useMenuCardFit(
  card: RefObject<HTMLElement | null>,
  enabled: boolean,
  // Heading the docked Contents (`data-menu-joined`): as wide as the sidebar, it never gives way, but its wordmark goes
  // where the strip has to reach over it.
  joined = false,
): { form: MenuCardForm } {
  const room = useMenuCardRoom(card, enabled);
  const [fixed, setFixed] = useState<MenuCardFixed>({ full: null, icon: null });
  // What a joined box holds, from its left edge.
  const [held, setHeld] = useState<number | null>(null);
  const form = !enabled
    ? 'full'
    : !joined
      ? menuCardFormFor(room, fixed)
      : room !== null && held !== null && room < held
        ? 'bare'
        : 'full';
  // The compact width the whole box was last measured afresh for.
  const retried = useRef<number | null>(null);
  // What the drawn form takes, measured as it lands and again as the box's parts resize (a mode's name changing the
  // switch's width). Bare is the last form, with nothing to measure it against.
  useLayoutEffect(() => {
    const el = card.current;
    if (!enabled || !el || form === 'bare') return;
    const slot = form;
    const measure = () => {
      const box = el.getBoundingClientRect();
      if (joined) {
        const last = el.lastElementChild;
        if (last) setHeld(Math.ceil(last.getBoundingClientRect().right - box.left));
        return;
      }
      const need = Math.ceil(box.width);
      // Whole, also the box's own width as the strip goes by it; compact forms keep the last one.
      // So is what the mode switch's name takes of it, which Quick Pick counts on (menuNameRoom).
      if (slot === 'full') {
        if (el.dataset.menuNaturalWidth !== String(need)) retried.current = null;
        el.setAttribute('data-menu-natural-width', String(need));
        el.setAttribute('data-menu-name-room', String(switchNameRoom(el)));
      } else if (wholeIsStale(el, need) && retried.current !== need) {
        // The whole width kept is another box's (the window has since crossed the width that drops the wordmark):
        // measured afresh, or the strip goes on giving way to a box that is no longer there. Once for each compact
        // width, so a box that never adds up cannot go back and forth.
        retried.current = need;
        setFixed({ full: null, icon: null });
        return;
      }
      setFixed((prev) => (prev[slot] === need ? prev : { ...prev, [slot]: need }));
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const resize = new ResizeObserver(measure);
    for (const part of el.children) resize.observe(part);
    return () => resize.disconnect();
  }, [enabled, card, form, joined, room]);
  return { form };
}
