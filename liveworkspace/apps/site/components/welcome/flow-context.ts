'use client';

// What a step hands the dock (liveworkspace/docs/specs/003-accounts/onboarding.md "Back, Skip and Continue"): the work
// its Continue does first (saving a name, making a team, saving a key), which can keep the person on the step by
// answering false, and the pieces of the stage picture its choices change.
import { createContext, useContext, useEffect, useRef } from 'react';
import type { ArtState } from './art';

export type StepContext = {
  /** Sets (or with null clears) the work Continue does before moving on. */
  setContinue: (run: (() => Promise<boolean>) | null) => void;
  /** Changes the stage picture to follow a choice. */
  setArt: (patch: Partial<ArtState>) => void;
  /** Says something to screen readers (a save, a connection, a refusal). */
  announce: (text: string) => void;
};

export const StepCtx = createContext<StepContext>({
  setContinue: () => {},
  setArt: () => {},
  announce: () => {},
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
