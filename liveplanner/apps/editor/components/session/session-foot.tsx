'use client';

// A Session tab's foot (docs/specs/026-plan/session-tabs.md "The action bar"): the strips and the action bar under the
// card, at the page's foot, full width. Its height, kept here while it is on screen, lifts the bottom-right cluster
// just above it (CanvasChrome), so the cluster never sits on the bar. Publishing notifies only on a change.
import { useLayoutEffect, useRef, useSyncExternalStore, type ReactNode } from 'react';

let height = 0;
const listeners = new Set<() => void>();
const publish = (next: number) => {
  if (next === height) return;
  height = next;
  for (const l of listeners) l();
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
const read = () => height;

// The foot's height in px, 0 with none on screen.
export function useSessionFootHeight(): number {
  return useSyncExternalStore(subscribe, read, () => 0);
}

export function SessionFoot({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => publish(Math.round(el.getBoundingClientRect().height));
    measure();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    observer?.observe(el);
    return () => {
      observer?.disconnect();
      publish(0);
    };
  }, []);
  return (
    <div ref={ref} className="shrink-0" data-session-foot="">
      {children}
    </div>
  );
}
