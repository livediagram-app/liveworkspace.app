'use client';
// Which part of the dashboard is in view, for the sidebar's jump list (docs/specs/040-publishing/site-dashboard.md "The
// switch"). One IntersectionObserver over the cards; a part just jumped to stays the one while most of it shows.
import { useEffect, useSyncExternalStore } from 'react';
import type { DashPart } from './dash-ui';

let current: DashPart = 'publishing';
let pinned: DashPart | null = null;
const listeners = new Set<() => void>();
function set(part: DashPart) {
  if (part === current) return;
  current = part;
  for (const l of listeners) l();
}
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

export const useCurrentPart = (): DashPart =>
  useSyncExternalStore(
    subscribe,
    () => current,
    () => 'publishing' as const,
  );

export function pinPart(part: DashPart): void {
  pinned = part;
  set(part);
}

/** How much of a card shows before it counts as the one in view. */
const MOSTLY = 0.75;

export type Seen = { part: DashPart; ratio: number; height: number };

/** The part in view, of the cards in the page's order. */
export function partInView(seen: readonly Seen[], jumped: DashPart | null): DashPart | null {
  const mostly = seen.filter((s) => s.ratio >= MOSTLY);
  if (jumped && mostly.some((s) => s.part === jumped)) return jumped;
  if (mostly.length > 0) return mostly[0]!.part;
  const [most] = [...seen].sort((a, b) => b.height - a.height);
  return most && most.height > 0 ? most.part : null;
}

/** Watches the cards drawn; `drawn` changes when cards come or go. */
export function useWatchParts(drawn: string): void {
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    const cards = [...document.querySelectorAll<HTMLElement>('[data-dash-card]')];
    const seen = new Map<Element, Seen>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const e of entries)
          seen.set(e.target, {
            part: (e.target as HTMLElement).dataset.dashCard as DashPart,
            ratio: e.intersectionRatio,
            height: e.intersectionRect.height,
          });
        const now = cards.flatMap((c) => seen.get(c) ?? []);
        const part = partInView(now, pinned);
        if (pinned && part !== pinned && now.some((s) => s.part === pinned && s.ratio === 0))
          pinned = null;
        if (part) set(part);
      },
      {
        root: document.querySelector('[data-dashboard-scroll]'),
        threshold: [0, 0.25, 0.5, 0.75, 1],
      },
    );
    for (const c of cards) observer.observe(c);
    return () => observer.disconnect();
  }, [drawn]);
}
