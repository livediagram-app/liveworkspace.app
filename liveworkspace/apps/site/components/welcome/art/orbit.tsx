'use client';

// The orbits (liveworkspace/docs/specs/003-accounts/onboarding.md "Behaviour", Orbits): items travelling slowly round
// their ring, a lap in 60 to 90 seconds, labels upright under them, tucking behind the prism as they pass it. One
// animation-frame loop for the page drives every orbit shown; each item writes its own transform, stacking and
// opacity, so nothing is laid out again per frame. Frames stop in a hidden tab, and a frame never advances the orbit
// time by more than 100 ms, so it picks up where it was. At time 0 the items stand where the still picture draws them,
// which is all reduced motion shows.

import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
  type ReactNode,
} from 'react';

type Tick = (t: number) => void;

/** Seconds the orbits have run, shared by every picture so a leaving copy and its arriving one agree. */
let orbitTime = 0;
const ticks = new Set<Tick>();
let raf = 0;
let last: number | null = null;

/** The most one frame moves the orbits on: a tab shown again resumes rather than jumps. */
export const ORBIT_MAX_STEP_S = 0.1;

function frame(now: number) {
  if (last !== null) orbitTime += Math.min(ORBIT_MAX_STEP_S, Math.max(0, (now - last) / 1000));
  last = now;
  for (const tick of ticks) tick(orbitTime);
  raf = ticks.size ? requestAnimationFrame(frame) : 0;
  if (!raf) last = null;
}

/** Runs `tick` every frame with the orbit time until the answer is called. */
export function subscribeOrbit(tick: Tick): () => void {
  ticks.add(tick);
  if (!raf && typeof requestAnimationFrame === 'function') {
    last = null;
    raf = requestAnimationFrame(frame);
  }
  return () => {
    ticks.delete(tick);
    if (!ticks.size && raf) {
      cancelAnimationFrame(raf);
      raf = 0;
      last = null;
    }
  };
}

/** For tests: the orbit time, and setting it. */
export const orbitClock = {
  now: () => orbitTime,
  set: (t: number) => {
    orbitTime = t;
  },
};

/** An elliptical ring round (cx, cy), tilted, travelled once every `lap` seconds, clockwise (1) or not (-1). */
export type Ring = {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  /** Degrees. */
  tilt?: number;
  lap: number;
  dir: 1 | -1;
};

/** Where an item that starts at `angle` degrees on the ring is after `t` seconds; `depth` runs from -1 (behind, at the
 *  top of the ring) to 1 (in front, at its foot). */
export function ringPoint(
  ring: Ring,
  angle: number,
  t: number,
): { x: number; y: number; depth: number } {
  const a = (angle * Math.PI) / 180 + (ring.dir * 2 * Math.PI * t) / ring.lap;
  const lx = ring.rx * Math.cos(a);
  const ly = ring.ry * Math.sin(a);
  const tilt = ((ring.tilt ?? 0) * Math.PI) / 180;
  return {
    x: ring.cx + lx * Math.cos(tilt) - ly * Math.sin(tilt),
    y: ring.cy + lx * Math.sin(tilt) + ly * Math.cos(tilt),
    depth: Math.sin(a),
  };
}

/** Whether motion is reduced (the system's or the account's), as the flow knows it. */
export const ReduceMotionCtx = createContext(false);

const WIDE = '(min-width: 1024px)';
function subscribeWide(change: () => void): () => void {
  const query = window.matchMedia?.(WIDE);
  query?.addEventListener?.('change', change);
  return () => query?.removeEventListener?.('change', change);
}
const isWide = () => window.matchMedia?.(WIDE).matches === true;

type Field = { add: (tick: Tick) => () => void; time: () => number };
const FieldCtx = createContext<Field>({ add: () => () => {}, time: () => 0 });

/** A picture whose items orbit: running while it is the one shown (the desktop's from `lg`, else the phone's) and
 *  motion is not reduced; else still, at time 0. */
export function OrbitField({ phone, children }: { phone: boolean; children: ReactNode }) {
  const reduce = useContext(ReduceMotionCtx);
  const wide = useSyncExternalStore(subscribeWide, isWide, () => true);
  const live = !reduce && (phone ? !wide : wide);
  const listeners = useRef(new Set<Tick>());
  useEffect(() => {
    if (!live) {
      for (const tick of listeners.current) tick(0);
      return;
    }
    return subscribeOrbit((t) => {
      for (const tick of listeners.current) tick(t);
    });
  }, [live]);
  const field = useMemo<Field>(
    () => ({
      add: (tick) => {
        listeners.current.add(tick);
        return () => listeners.current.delete(tick);
      },
      time: () => (live ? orbitTime : 0),
    }),
    [live],
  );
  return <FieldCtx.Provider value={field}>{children}</FieldCtx.Provider>;
}

/** Follows an item round its ring: `move` gets its place now and every frame. */
export function useOrbitFollow(
  ring: Ring,
  angle: number,
  move: (p: { x: number; y: number; depth: number }) => void,
) {
  const field = useContext(FieldCtx);
  const latest = useRef({ ring, angle, move });
  useLayoutEffect(() => {
    latest.current = { ring, angle, move };
  });
  useLayoutEffect(() => {
    const tick: Tick = (t) => {
      const { ring: r, angle: a, move: m } = latest.current;
      m(ringPoint(r, a, t));
    };
    tick(field.time());
    return field.add(tick);
  }, [field]);
}

/** The prism an orbit passes behind: its centre and half its width, in the stage's pixels. */
export type Hub = { x: number; y: number; half: number };

/** How visible a label is at a place on the ring: hidden while its item is behind the prism, fading in as it comes
 *  out from behind. */
export function labelOpacity(p: { x: number; y: number; depth: number }, hub: Hub): number {
  if (p.depth >= 0) return 1;
  const clear = Math.abs(p.x - hub.x) - hub.half;
  return Math.max(0, Math.min(1, clear / 90));
}

const transformAt = (x: number, y: number, depth: number) =>
  `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) scale(${(0.9 + 0.1 * ((depth + 1) / 2)).toFixed(3)})`;

/** An item on a ring: its children drawn round its centre (0, 0), its label under it. In front of the prism at the
 *  ring's foot, behind it (smaller and dimmer, the label faded) at its top. */
export function Orbiter({
  ring,
  angle,
  hub,
  children,
  label,
}: {
  ring: Ring;
  angle: number;
  hub: Hub;
  children: ReactNode;
  label?: ReactNode;
}) {
  const field = useContext(FieldCtx);
  const box = useRef<HTMLDivElement>(null);
  const tag = useRef<HTMLDivElement>(null);
  const start = ringPoint(ring, angle, field.time());
  useOrbitFollow(ring, angle, (p) => {
    const el = box.current;
    if (!el) return;
    el.style.transform = transformAt(p.x, p.y, p.depth);
    const z = p.depth >= 0 ? '3' : '1';
    if (el.style.zIndex !== z) el.style.zIndex = z;
    el.style.opacity = (p.depth >= 0 ? 1 : 0.72 + 0.28 * (1 + p.depth)).toFixed(3);
    if (tag.current) tag.current.style.opacity = labelOpacity(p, hub).toFixed(3);
  });
  return (
    <div
      ref={box}
      data-orbiter=""
      className="absolute left-0 top-0"
      style={{
        transform: transformAt(start.x, start.y, start.depth),
        zIndex: start.depth >= 0 ? 3 : 1,
      }}
    >
      {children}
      {label ? (
        <div
          ref={tag}
          aria-hidden
          className="pointer-events-none absolute left-0 top-0"
          style={{ opacity: labelOpacity(start, hub) }}
        >
          {label}
        </div>
      ) : null}
    </div>
  );
}
