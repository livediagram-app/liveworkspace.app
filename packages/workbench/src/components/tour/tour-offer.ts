'use client';

import { useEffect, useRef, useSyncExternalStore, type ReactNode } from 'react';
import { createListeners } from '../../lib/listeners';

// The tours on offer on this page (docs/specs/007-editor/editor-tour.md "Where it appears"): each tour host publishes
// its tour here while the person could take it (in its mode, its kind selected, its tool in hand), and the footer's
// Learn button (TourOfferButton) is named for the most relevant one not yet taken. A taken tour (`seen`) stays here
// marked `taken`, so Learn lists it as done, but never names the button: it does again when its Settings › Getting
// Started switch is turned on, which clears the record the host reads. Nothing here starts a tour: Learn does.
// A module store, like the modal guard: one editor per page.

/** How specific a tour's moment is: the most specific on offer wins the button. */
export const TOUR_OFFER_RANK = {
  // A mode's or a tab's own tour (Diagram, Draw, Workshop, Plan, Forms, Pages, ...).
  mode: 1,
  // A tool in hand (Avatar mode), or a surface on the tab (a dashboard).
  tool: 2,
  // The selected element's own tour (an element tour).
  element: 3,
} as const;

// The eyebrow without a closing " tour" (any case, after any whitespace). A scan, not `/\s+tour$/i`, which is
// quadratic on a long run of whitespace (CodeQL js/polynomial-redos).
function withoutTourWord(eyebrow: string): string {
  if (eyebrow.slice(-4).toLowerCase() !== 'tour') return eyebrow;
  const before = eyebrow.slice(0, -4);
  const trimmed = before.trimEnd();
  return trimmed.length < before.length ? trimmed : eyebrow;
}

// Words the button keeps small in a tour's name.
const SMALL_WORDS = new Set(['and', 'or', 'of', 'in', 'a', 'an', 'the']);

/** A tour's name from its card's eyebrow, in title case: "Hub and spoke tour" → "Hub and Spoke". */
export function tourNameOf(eyebrow: string): string {
  return withoutTourWord(eyebrow)
    .split(' ')
    .map((w, i) => (i > 0 && SMALL_WORDS.has(w) ? w : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(' ');
}

export type TourOffer = {
  /** The host's own key: one offer per host. */
  id: string;
  /** The tour's name as the button says it: "Draw" reads "Start Draw Tour". */
  name: string;
  /** The button's whole words when they are not "Start <name> Tour" (livehuddle's "Ask the Receptionist"), and its hover line. */
  label?: string;
  description?: string;
  rank: number;
  /** Starts the tour (a press on the button). */
  start: () => void;
  /** The first time this offer is on the button in a page load: the host's own literal telemetry. */
  onShown?: () => void;
  /** The host publishes its own lessons to Learn (useLearnLessons: livediagram's Watch It Built, liveplanner's
   *  tracks), so Learn lists those and not this offer; its `start` opens Learn. */
  ownPanel?: boolean;
  /** Taken (the host's `seen`): never names the button; Learn lists it as done. */
  taken?: boolean;
  /** Its glyph on the Learn row's plate (a play mark when absent). */
  icon?: ReactNode;
  /** How long it is ("6 steps"), worked out only as Learn opens, so offering it costs nothing; may load. */
  length?: () => string | undefined | Promise<string | undefined>;
};

const offers = new Map<string, TourOffer & { order: number }>();
let order = 0;
let top: TourOffer | null = null;
// Every offer on now (publishTourOffer keeps it), one array per change so a snapshot is stable.
let all: readonly TourOffer[] = [];
const listeners = createListeners();

// The most specific offer not yet taken; between equals, the latest published.
function pick(): TourOffer | null {
  let best: (TourOffer & { order: number }) | null = null;
  for (const offer of offers.values()) {
    if (offer.taken) continue;
    if (!best || offer.rank > best.rank || (offer.rank === best.rank && offer.order > best.order))
      best = offer;
  }
  return best;
}

/** Publishes `id`'s offer, or takes it back (null). */
export function publishTourOffer(id: string, offer: TourOffer | null): void {
  if (offer) offers.set(id, { ...offer, order: ++order });
  else if (!offers.delete(id)) return;
  top = pick();
  // Every offer, taken ones too, most specific first and, between equals, the latest: Learn's lessons.
  all = [...offers.values()].sort((a, b) => b.rank - a.rank || b.order - a.order);
  listeners.notify();
}

/** The offer naming the button now, or null for none (every one taken, or none on offer). */
export function tourOffer(): TourOffer | null {
  return top;
}

export function useTourOffer(): TourOffer | null {
  return useSyncExternalStore(listeners.subscribe, tourOffer, () => null);
}

const allOffers = (): readonly TourOffer[] => all;

export function useTourOffers(): readonly TourOffer[] {
  return useSyncExternalStore(listeners.subscribe, allOffers, () => EMPTY);
}
const EMPTY: readonly TourOffer[] = [];

/**
 * Offers a host's tour while `offer` is non-null, and takes it back when null or on unmount. `seen` is the host's taken
 * record, the same one its Settings › Getting Started switch reads (on means not seen): a seen tour stays on offer
 * marked taken, so Learn lists it as done, but no longer names the button, and its switch brings it back. Republished
 * only when its words, rank or taken state change; `start` and `onShown` are read when called, so a host may pass fresh
 * closures every render.
 */
export function useOfferTour(
  id: string,
  offer: {
    name: string;
    label?: string;
    description?: string;
    rank: number;
    start: () => void;
    onShown?: () => void;
    /** The tour is taken (started, finished or skipped): it no longer names the button, and Learn shows it done. */
    seen?: boolean;
    ownPanel?: boolean;
    icon?: ReactNode;
    length?: () => string | undefined | Promise<string | undefined>;
  } | null,
): void {
  const latest = useRef(offer);
  useEffect(() => {
    latest.current = offer;
  });
  const name = offer ? offer.name : null;
  const taken = offer?.seen === true;
  const rank = offer?.rank ?? 0;
  const label = offer?.label;
  const description = offer?.description;
  const ownPanel = offer?.ownPanel === true;
  useEffect(() => {
    if (name === null) {
      publishTourOffer(id, null);
      return;
    }
    publishTourOffer(id, {
      id,
      name,
      ...(label ? { label } : {}),
      ...(description ? { description } : {}),
      ...(ownPanel ? { ownPanel } : {}),
      ...(taken ? { taken } : {}),
      rank,
      start: () => latest.current?.start(),
      onShown: () => latest.current?.onShown?.(),
      // Read as Learn draws, so a new glyph or count never republishes the offer.
      get icon() {
        return latest.current?.icon;
      },
      length: () => latest.current?.length?.(),
    });
  }, [id, name, label, description, rank, ownPanel, taken]);
  useEffect(() => () => publishTourOffer(id, null), [id]);
}

/** A tour's length on its Learn badge: "6 steps", counted as its card counts them ("1 of 6"): the bookend cards
 *  (an outro, `card`) sit outside the count, as useTourEngine's `countableSteps` leaves them (Work Tracker 1660: the
 *  badge said one more than the tour). */
export const stepsLength = (steps: readonly object[]): string | undefined => {
  let n = 0;
  for (const step of steps) if (!('card' in step && step.card)) n++;
  return n > 0 ? `${n} ${n === 1 ? 'step' : 'steps'}` : undefined;
};

/** Every offer withdrawn, for tests. */
export function resetTourOffersForTests(): void {
  offers.clear();
  top = null;
  all = [];
  order = 0;
  listeners.notify();
}
