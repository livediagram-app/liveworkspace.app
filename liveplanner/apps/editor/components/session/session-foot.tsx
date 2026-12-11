'use client';

// A Session tab's foot (docs/specs/026-plan/session-tabs.md "The action bar"): the strips and the action bar under the
// card, at the page's foot, full width. Its height, kept here while it is on screen, lifts the bottom-right cluster
// just above it (CanvasChrome), so the cluster never sits on the bar. The cluster's own height comes back the other
// way, so the card's Details column ends above it rather than under it. Publishing notifies only on a change.
import {
  useLayoutEffect,
  useRef,
  useSyncExternalStore,
  type ReactNode,
  type RefObject,
} from 'react';

function heightStore() {
  let height = 0;
  const listeners = new Set<() => void>();
  const subscribe = (l: () => void) => {
    listeners.add(l);
    return () => listeners.delete(l);
  };
  const read = () => height;
  const publish = (next: number) => {
    if (next === height) return;
    height = next;
    for (const l of listeners) l();
  };
  return { subscribe, read, publish };
}
const none = () => 0;

const foot = heightStore();
const cluster = heightStore();

// Keeps a store at an element's height while `on` and it is mounted, 0 otherwise.
function useMeasureInto(
  ref: RefObject<HTMLElement | null>,
  store: ReturnType<typeof heightStore>,
  on: boolean,
) {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !on) return;
    const measure = () => store.publish(Math.round(el.getBoundingClientRect().height));
    measure();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    observer?.observe(el);
    return () => {
      observer?.disconnect();
      store.publish(0);
    };
  }, [ref, store, on]);
}

// The foot's height in px, 0 with none on screen.
export function useSessionFootHeight(): number {
  return useSyncExternalStore(foot.subscribe, foot.read, none);
}

// The bottom-right cluster's height in px while it floats over a Session tab off a phone, 0 when it is empty or elsewhere.
export function useSessionClusterHeight(): number {
  return useSyncExternalStore(cluster.subscribe, cluster.read, none);
}

// CanvasChrome measures the cluster with this while it sits over a Session tab's foot.
export function usePublishSessionCluster(ref: RefObject<HTMLElement | null>, on: boolean) {
  useMeasureInto(ref, cluster, on);
}

export function SessionFoot({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useMeasureInto(ref, foot, true);
  return (
    // A strip folded into a button (a phone held sideways, FeedbackStrip) sits at the start of the action bar's row, its
    // sheet opening over the card's foot across the foot's width.
    <div
      ref={ref}
      className="relative shrink-0 landscape-phone:has-[[data-strip-folded]]:flex"
      data-session-foot=""
    >
      {children}
    </div>
  );
}
