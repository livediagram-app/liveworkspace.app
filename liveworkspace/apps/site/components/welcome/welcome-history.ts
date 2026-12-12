'use client';

// Back where you were (liveworkspace/docs/specs/003-accounts/onboarding.md "Saved as you go"): the opening screen's own
// address, the browser's Back and Forward moving between the screens, and each move remembered for 10 minutes for this
// account (welcome-memory.ts), forgotten at the finish.
import { useEffect, type RefObject } from 'react';
import type { BrandApp } from '@liveworkspace/brand';
import type { OnboardingState } from '@liveworkspace/settings/onboarding';
import type { Screen } from './flow-model';
import { forgetWelcome, rememberWelcome, stepFromSearch, stepHref } from './welcome-memory';

export function useWelcomeHistory({
  opening,
  here,
  go,
  account,
  screen,
  startApp,
  progress,
  leaving,
}: {
  opening: Screen;
  /** The screen shown now, read when the browser moves. */
  here: RefObject<Screen>;
  /** A move to a screen without a new history entry (the browser made it). */
  go: (to: Screen) => void;
  account: string;
  screen: Screen;
  startApp: BrandApp;
  progress: OnboardingState;
  leaving: boolean;
}): void {
  useEffect(() => {
    window.history.replaceState({ welcome: opening }, '', stepHref(window.location.href, opening));
  }, [opening]);

  useEffect(() => {
    const popped = () => {
      const to = stepFromSearch(window.location.search) ?? 'welcome';
      if (to !== here.current) go(to);
    };
    window.addEventListener('popstate', popped);
    return () => window.removeEventListener('popstate', popped);
  }, [go, here]);

  useEffect(() => {
    if (!account || leaving) return;
    if (screen === 'finish') return forgetWelcome();
    rememberWelcome({ account, screen, startApp, state: progress });
  }, [account, screen, startApp, progress, leaving]);
}
