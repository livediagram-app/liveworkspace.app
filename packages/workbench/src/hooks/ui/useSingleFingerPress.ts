'use client';

import { useEffect, useRef } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { isSecondFinger } from '../../lib/second-finger';

/** How far a finger moves before its press is a drag of its own, in screen px. */
export const SINGLE_FINGER_SLOP_PX = 8;

type Place = (lifted: boolean) => void;

/**
 * For a tool that acts on the press itself (a point placed, a wall started, a fill): the first finger of a pinch lands
 * a moment before the second, so a touch press is held until it is known to be one finger. It acts where it landed as
 * the finger lifts (`lifted`: no release is still to come) or once it has moved past the slop, and never when a second
 * finger lands first. A mouse or a pen acts at once.
 *
 * `press(e, place)` answers whether it took the press; false leaves it to act now. A second finger's own press is always
 * taken, and places nothing. `inHand` is the tool: a held press goes when it changes.
 */
export function useSingleFingerPress(
  inHand: unknown,
): (
  e: Pick<ReactPointerEvent, 'pointerType' | 'isPrimary' | 'pointerId' | 'clientX' | 'clientY'>,
  place: Place,
) => boolean {
  const drop = useRef<(() => void) | null>(null);
  useEffect(() => () => drop.current?.(), [inHand]);
  return (e, place) => {
    if (e.pointerType !== 'touch') return false;
    drop.current?.();
    if (isSecondFinger(e)) return true;
    const { pointerId, clientX, clientY } = e;
    const end = () => {
      drop.current = null;
      window.removeEventListener('pointerdown', onOther, true);
      window.removeEventListener('pointermove', onMove, true);
      window.removeEventListener('pointerup', onUp, true);
      window.removeEventListener('pointercancel', onCancel, true);
    };
    const act = (lifted: boolean) => {
      end();
      place(lifted);
    };
    const onOther = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) end();
    };
    const onMove = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      if (Math.hypot(ev.clientX - clientX, ev.clientY - clientY) > SINGLE_FINGER_SLOP_PX)
        act(false);
    };
    const onUp = (ev: PointerEvent) => {
      if (ev.pointerId === pointerId) act(true);
    };
    const onCancel = (ev: PointerEvent) => {
      if (ev.pointerId === pointerId) end();
    };
    window.addEventListener('pointerdown', onOther, true);
    window.addEventListener('pointermove', onMove, true);
    window.addEventListener('pointerup', onUp, true);
    window.addEventListener('pointercancel', onCancel, true);
    drop.current = end;
    return true;
  };
}
