'use client';

// A step change (liveworkspace/docs/specs/003-accounts/onboarding.md "Behaviour", Motion; blueprint "Layout"): the
// screen that was here stays a moment as a leaving layer, placed over the top, hidden from screen readers and not
// pressable, sliding away and fading (`wl-step-out`), while the new one slides in from the other side (`wl-step-in`).
// `--wl-dir` on the flow says which side. The box's height eases from the old screen's to the new one's, measured from
// a wrapper that is never keyed, so nothing under it jumps. Under reduced motion there is no leaving layer: the new
// screen fades in and the height changes at once.
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { MOTION_MS } from '@liveworkspace/style-guards/motion';

/** How long a leaving layer may stay when no animation ends it (reduced motion turned on mid-move, a test DOM). */
export const LEAVING_MS = MOTION_MS.long + 50;

export function StepSwap({
  id,
  render,
  reduce,
  late = false,
  clip = false,
  className = '',
}: {
  /** The screen shown; a new one starts the change. */
  id: string;
  /** Draws a screen; `leaving` is the copy on its way out, which must hold no refs and no live state. */
  render: (id: string, leaving: boolean) => ReactNode;
  reduce: boolean;
  /** Arrives a beat after the picture (the heading). */
  late?: boolean;
  /** Clips what overflows the easing height (the heading, whose words would cross the dock under it). */
  clip?: boolean;
  className?: string;
}) {
  const [shown, setShown] = useState(id);
  const [leaving, setLeaving] = useState<string | null>(null);
  if (shown !== id) {
    setShown(id);
    setLeaving(reduce ? null : shown);
  }

  const inner = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number | null>(null);
  const [eased, setEased] = useState(false);
  useLayoutEffect(() => {
    const el = inner.current;
    if (!el) return;
    const measure = () => setHeight(el.offsetHeight);
    measure();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    observer?.observe(el);
    // The first height is set, not eased: the box never animates its own mount.
    const frame =
      typeof requestAnimationFrame === 'function' ? requestAnimationFrame(() => setEased(true)) : 0;
    return () => {
      observer?.disconnect();
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  useEffect(() => {
    if (leaving === null) return;
    const timer = setTimeout(() => setLeaving(null), LEAVING_MS);
    return () => clearTimeout(timer);
  }, [leaving]);

  return (
    <div
      data-step-swap=""
      className={`relative w-full ${clip ? '[overflow-x:visible] [overflow-y:clip]' : ''} ${
        eased && !reduce ? 'wl-height' : ''
      } ${className}`}
      style={{ height: height ?? undefined }}
    >
      <div ref={inner}>
        <div
          key={id}
          className={reduce ? 'animate-fade-in' : `wl-step-in${late ? ' wl-step-in-late' : ''}`}
        >
          {render(id, false)}
        </div>
      </div>
      {leaving !== null ? (
        <div
          key={`leaving-${leaving}`}
          aria-hidden
          inert
          data-leaving=""
          className="wl-step-out absolute inset-x-0 top-0"
          onAnimationEnd={(e) => {
            if (e.target === e.currentTarget) setLeaving(null);
          }}
        >
          {render(leaving, true)}
        </div>
      ) : null}
    </div>
  );
}
