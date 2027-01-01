'use client';
// When everything under the top card is drawn (docs/specs/040-publishing/site-dashboard.md "What it shows, in order"): at
// once, whole, so nothing already on screen moves as the numbers, answers and links arrive.
import { useEffect, useState } from 'react';
import { useDashboard } from './dashboard-store';

/** How long a slow read holds the rest back. */
export const HOLD_MS = 4_000;

export function useBelowReady(signedIn: boolean): boolean {
  const settled = useDashboard((s) => s.settled);
  const [waited, setWaited] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setWaited(true), HOLD_MS);
    return () => window.clearTimeout(timer);
  }, []);
  return !signedIn || settled || waited;
}
