'use client';

import { useLayoutEffect, useState, type RefObject } from 'react';

/** The strip's card as last drawn, for the hooks that measure it to start again on: they read `cardRef` in their own
 *  effect, before the first paint, and again once this changes. A strip draws its card afresh as it starts or stops
 *  giving way, or as a phone's row comes and goes, and a measure still watching the card that went answers nothing
 *  more: the strip then stands unfolded, or keeps clearances long out of date (Work Tracker 2181). */
export function useStripCard(cardRef: RefObject<HTMLElement | null>): HTMLElement | null {
  const [card, setCard] = useState<HTMLElement | null>(null);
  // oxlint-disable-next-line react/exhaustive-deps -- read after every commit, as no dependency says a ref moved; the same card again renders nothing
  useLayoutEffect(() => setCard(cardRef.current));
  return card;
}
