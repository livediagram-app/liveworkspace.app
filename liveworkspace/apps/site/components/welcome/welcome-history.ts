'use client';

// Back where you were (liveworkspace/docs/specs/003-accounts/onboarding.md "Saved as you go"): the opening screen's own
// address, the browser's Back and Forward moving between the screens, and each move remembered for 10 minutes for this
// account (welcome-memory.ts), forgotten at the finish.
import { useEffect, type RefObject } from 'react';
import type { BrandApp } from '@liveworkspace/brand';
import type { OnboardingState } from '@liveworkspace/platform-kit/onboarding';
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
  /** Where the flow stands now (the screen shown, or the one a move has saved it at), read when the browser moves
   *  and remembered. */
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
    // Where the flow stands (`here`), which can be ahead of the screen drawn: Get Pro saves it at Start while Pro
    // stays on screen until the checkout opens, and the checkout's return must open at Start.
    rememberWelcome({ account, screen: here.current, startApp, state: progress });
  }, [account, screen, here, startApp, progress, leaving]);
}
