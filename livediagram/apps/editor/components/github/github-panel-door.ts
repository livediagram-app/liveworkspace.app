'use client';

// Asks the badge to open its panel from elsewhere: back from signing in to GitHub, or from the Tools page. One ask at a
// time, kept until the badge is there to take it (the diagram may still be loading).
import { useSyncExternalStore } from 'react';

let asked = false;
const listeners = new Set<() => void>();
const say = (next: boolean) => {
  if (asked === next) return;
  asked = next;
  for (const l of listeners) l();
};

export const askGithubPanel = (): void => say(true);
export const takeGithubPanelAsk = (): void => say(false);

export function useGithubPanelAsk(): boolean {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => void listeners.delete(l);
    },
    () => asked,
    () => false,
  );
}
