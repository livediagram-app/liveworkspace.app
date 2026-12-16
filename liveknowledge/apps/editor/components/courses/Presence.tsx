'use client';

// Anything a course adds or takes away eases in and out (docs/specs/004-interface-design/motion.md "Rows that come
// and go"): a question, a page in the sidebar, a question's editor. Rows of any height, so it slides the row track from
// 0fr to 1fr (as Collapse does) with a short fade and drift, rather than the fixed-height slide-row keyframes.
//
// `appear` grows it in on mount; `leaving` shrinks it out, and `onLeft` runs once it is gone, so the caller removes it
// (or calls the server) only after it has left. Reduced motion snaps both ways.
import { useLatest } from '@liveworkspace/workbench/hooks/ui/useLatest';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { prefersReducedMotion } from '@liveworkspace/ui';

const LEFT_FALLBACK_MS = 320;

// No matchMedia (the server render, a test DOM) is taken as reduced, so the content shows without waiting.
const reduced = () => globalThis.matchMedia === undefined || prefersReducedMotion();

export function Presence({
  as: Tag = 'div',
  appear = false,
  leaving = false,
  onLeft,
  className = '',
  children,
}: {
  /** `li` when it stands in a list (the course's sidebar). */
  as?: 'div' | 'li';
  appear?: boolean;
  leaving?: boolean;
  onLeft?: () => void;
  className?: string;
  children: ReactNode;
}) {
  const [shown, setShown] = useState(!appear || reduced());
  // Clipped only while it moves: at rest a focus ring or outline must not be cut off.
  const [still, setStill] = useState(!appear || reduced());
  const left = useRef(false);
  const latest = useLatest(onLeft);

  // Grow in: drawn closed for a frame, then opened, so the track has somewhere to run from.
  useEffect(() => {
    if (shown || leaving) return;
    const frame = requestAnimationFrame(() => setShown(true));
    return () => cancelAnimationFrame(frame);
    // oxlint-disable-next-line react/exhaustive-deps -- once, on mount
  }, []);

  // Shrink out: the transition's end (or a fallback, for a hidden tab) says it has gone.
  useEffect(() => {
    if (!leaving) {
      left.current = false;
      return;
    }
    const done = () => {
      if (left.current) return;
      left.current = true;
      latest.current?.();
    };
    if (reduced()) return done();
    const timer = window.setTimeout(done, LEFT_FALLBACK_MS);
    return () => window.clearTimeout(timer);
  }, [leaving, latest]);

  const open = shown && !leaving;
  return (
    <Tag
      inert={leaving || undefined}
      onTransitionEnd={(e) => {
        if (e.target !== e.currentTarget) return;
        if (!leaving) return setStill(true);
        if (left.current) return;
        left.current = true;
        latest.current?.();
      }}
      className={`grid motion-safe:transition-[grid-template-rows,opacity,translate] motion-safe:duration-200 motion-safe:ease-out ${
        open
          ? 'grid-rows-[1fr] opacity-100'
          : 'pointer-events-none grid-rows-[0fr] -translate-y-1 opacity-0'
      } ${className}`}
    >
      <div className={still && !leaving ? 'min-h-0' : 'min-h-0 overflow-hidden'}>{children}</div>
    </Tag>
  );
}

/** Which ids in a list are new since it was last drawn, to grow them in; none on the list's first drawing. */
// Kept in state and moved on while rendering when the list changes (React's "storing information from previous
// renders"), so nothing reads a ref during render.
const NONE: ReadonlySet<string> = new Set();
export function useNewIds(ids: readonly string[]): ReadonlySet<string> {
  const key = ids.join('\n');
  const [seen, setSeen] = useState(() => ({ key, ids: new Set(ids), fresh: NONE }));
  if (seen.key === key) return seen.fresh;
  const fresh = new Set(ids.filter((id) => !seen.ids.has(id)));
  setSeen({ key, ids: new Set(ids), fresh });
  return fresh;
}
