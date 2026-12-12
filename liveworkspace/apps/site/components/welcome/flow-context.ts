'use client';

// What a step hands the dock (liveworkspace/docs/specs/003-accounts/onboarding.md "Back, Skip and Continue"): the work
// its Continue does first (saving a name, making a team, saving a key), which can keep the person on the step by
// answering false, and the pieces of the stage picture its choices change.
import { createContext, useContext, useEffect, useRef } from 'react';
import type { ArtItem, ArtItems, ArtState } from './art';

export type StepContext = {
  /** Sets (or with null clears) the work Continue does before moving on. */
  setContinue: (run: (() => Promise<boolean>) | null) => void;
  /** Changes the stage picture to follow a choice. */
  setArt: (patch: Partial<ArtState>) => void;
  /** Says something to screen readers (a save, a connection, a refusal). */
  announce: (text: string) => void;
  /** Makes the picture's items buttons doing what their rows do (or with null, pictures again). */
  setArtItems: (items: ArtItems | null) => void;
};

export const StepCtx = createContext<StepContext>({
  setContinue: () => {},
  setArt: () => {},
  announce: () => {},
  setArtItems: () => {},
});

export const useStep = () => useContext(StepCtx);

/** Registers the step's Continue work while the step is shown; always the latest closure. */
export function useContinue(run: () => Promise<boolean>) {
  const { setContinue } = useStep();
  const latest = useRef(run);
  useEffect(() => {
    latest.current = run;
  });
  useEffect(() => {
    setContinue(() => latest.current());
    return () => setContinue(null);
  }, [setContinue]);
}

/** Offers the picture's items while the step is shown; the step's own controls do the same. Sent on again only when
 *  what they show changes (names, picked, disabled), and each runs the step's latest handler. */
export function useArtItems(items: ArtItems) {
  const { setArtItems } = useStep();
  const latest = useRef(items);
  useEffect(() => {
    latest.current = items;
  });
  const shows = Object.entries(items)
    .map(([key, item]) => `${key}|${item.label}|${item.pressed}|${item.disabled}`)
    .join(';');
  useEffect(() => {
    const live: Record<string, ArtItem> = {};
    for (const [key, item] of Object.entries(latest.current)) {
      live[key] = { ...item, run: () => latest.current[key]?.run() };
    }
    setArtItems(live);
  }, [setArtItems, shows]);
  useEffect(() => () => setArtItems(null), [setArtItems]);
}
