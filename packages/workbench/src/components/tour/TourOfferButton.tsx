'use client';

import { useEffect } from 'react';
import { lucidePlay } from '@liveworkspace/icons/lucide';
import { lucideGlyph } from '@liveworkspace/ui';
import { useTourOffer } from './tour-offer';
import { closeLearn, learnIsOpen, openLearn, useLearnOpen } from './learn-store';
import { LearnHost, preloadLearn, type LearnCopy } from './LearnHost';
import { CHROME_TOUCH_GAP } from '../chrome/chrome-button';

const PlayGlyph = lucideGlyph(lucidePlay, 10);
// The play triangle inks 0.4px right of its viewBox centre at 10px: moved back by a transform, which lands on the
// device-pixel grid, where padding moves the glyph by whole CSS px (the browser snaps an svg's layout box), so a
// 1px pad left it up to 1.4px off (optical-alignment.md; the guard is in TourOfferButton.test.tsx).
export const PLAY_GLYPH_SHIFT_PX = -0.4;

// Offers already counted as shown in this page load, so each host's telemetry says so once.
const counted = new Set<string>();

/** The button's words for a tour's name: "Draw" → "Start Draw Tour". */
export const startTourLabel = (name: string) => `Start ${name} Tour`;

// The footer's Learn button (docs/specs/007-editor/editor-tour.md "Where it appears"): the one way into the tours and
// lessons. It leads the editor's bottom-bar cluster, left of Tools and Search, named for the most relevant tour on
// offer not yet taken (tour-offer.ts), "Start Draw Tour", "Watch It Built"; with none it is not drawn. A press opens
// Learn (liveworkspace/docs/specs/011-workbench/learn.md), the curriculum modal, and a second press closes it. A
// contained chip, as tall as its neighbours, the play glyph in a small accent disc and the words beside it; icon only
// on a phone, and wherever its neighbours drop their words (`labelled`), keeping its name for assistive technology.
// Learn itself (LearnHost) is mounted here whether or not the button shows, so a Settings rerun can open it too.
export function TourOfferButton({
  labelled = true,
  learn,
}: {
  labelled?: boolean;
  /** The app's words for Learn: its line under the title, its footer note. */
  learn?: LearnCopy;
}) {
  const offer = useTourOffer();
  const id = offer?.id ?? null;
  useEffect(() => {
    if (!id || counted.has(id)) return;
    counted.add(id);
    offer?.onShown?.();
    // oxlint-disable-next-line react/exhaustive-deps -- once per offer: a new name on the same host (another element kind) is a fresh id from its host
  }, [id]);
  const open = useLearnOpen();
  // The button reads Learn in every app, with no hover card; which tour it names is in its accessible name.
  const label = offer ? (offer.label ?? startTourLabel(offer.name)) : null;
  // A host with lessons of its own opens Learn itself (counting its own Opened event); any other press opens it here.
  const press = () => {
    if (learnIsOpen()) closeLearn();
    else if (offer?.ownPanel) offer.start();
    else openLearn();
  };
  return (
    <>
      {offer ? (
        <button
          type="button"
          onClick={press}
          onPointerEnter={() => void preloadLearn()}
          onFocus={() => void preloadLearn()}
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-label={`Learn, ${label}`}
          data-tour-offer={offer.id}
          className={`relative touch-target max-sm:mt-2 flex h-7 min-w-7 shrink-0 items-center justify-center gap-1.5 rounded-full border border-slate-200 bg-white px-1.5 text-slate-600 transition duration-micro hover:border-slate-300 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 sm:ml-1 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-slate-600 dark:hover:bg-slate-800 dark:hover:text-white ${CHROME_TOUCH_GAP} ${labelled ? 'sm:pl-1 sm:pr-2.5' : ''}`}
        >
          <span
            aria-hidden
            className="flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full bg-brand-700 text-white dark:bg-brand-600"
          >
            <PlayGlyph style={{ translate: `${PLAY_GLYPH_SHIFT_PX}px 0` }} />
          </span>
          {labelled ? (
            <span className="hidden whitespace-nowrap text-xs font-medium sm:inline">Learn</span>
          ) : null}
        </button>
      ) : null}
      <LearnHost {...(learn ? { copy: learn } : {})} />
    </>
  );
}

/** Forgets which offers were counted, for tests. */
export function resetTourOfferButtonForTests(): void {
  counted.clear();
}
