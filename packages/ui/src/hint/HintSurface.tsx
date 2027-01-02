'use client';

import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { POPOVER_VIEWPORT_MARGIN } from '../popover';
import {
  HINT_ARROW_PX,
  HINT_CARD_SURFACE,
  HINT_GAP_PX,
  HINT_TEXT_SURFACE,
  type HintKind,
} from './hint-constants';
import { fitToWords } from './fit-to-words';
import { placeHint, type HintLayout, type HintPlacement } from './place-hint';

// Still frames before an open hint stops following its trigger (about half a second), until input wakes it.
export const HINT_FOLLOW_IDLE_FRAMES = 30;
import type { HintSurfaceProps } from './useHint';

// One look for every hint (docs/specs/004-interface-design/tooltips-hover-cards-popovers.md "One line, one look"): the
// card, sized by its words; a preview's is as wide as the picture it frames.
// The negative margin: `fit-content` is held to the room right of `left`, so a hint beside the right edge would wrap
// when its words change or the window narrows. A screen's width more room, and only its words and its maximum size it.
const SURFACE: Record<HintKind, string> = {
  tooltip: `-mr-[100vw] ${HINT_TEXT_SURFACE}`,
  'hover-card': `-mr-[100vw] ${HINT_TEXT_SURFACE}`,
  preview: `w-80 p-2 ${HINT_CARD_SURFACE}`,
};

// The portalled box both hints paint into. Measured off-screen and hidden
// for its first frame, then placed beside the anchor; re-placed on scroll,
// resize, and whenever the anchor moves (a canvas pan or zoom) while open. Portalled to the <body> of the trigger's own
// document so it is never clipped by a panel and never moves the page (spec: no layout shift), and placed against that
// document's window: a trigger in a Document Picture-in-Picture window (livehuddle's mini view) shows its card there,
// not in the tab that opened it (Work Tracker 1109).

/** The document a trigger lives in and its window: the page's own unless the trigger was rendered into another (a
 *  Document Picture-in-Picture window), or none outside a browser. */
export function hintHost(target: Element | null): { doc: Document; win: Window } | null {
  const doc = target?.ownerDocument ?? (typeof document === 'undefined' ? null : document);
  if (!doc) return null;
  return { doc, win: doc.defaultView ?? window };
}

export function HintSurface({
  kind,
  anchor,
  surfaceProps,
  order,
  passThrough = kind === 'tooltip',
  children,
}: {
  kind: HintKind;
  anchor: () => Element | null;
  surfaceProps: HintSurfaceProps;
  /** The sides tried, in turn (placeHint's own order when absent). */
  order?: readonly HintPlacement[] | undefined;
  /** The pointer goes through it to whatever lies beneath: a tooltip, and a hover card with nothing to press (its
   *  words only), so a card left over a neighbouring control never takes that control's click (Work Tracker 1797). */
  passThrough?: boolean;
  children: ReactNode;
}) {
  const id = useId();
  const ref = useRef<HTMLDivElement>(null);
  const [layout, setLayout] = useState<HintLayout | null>(null);

  useLayoutEffect(() => {
    const host = hintHost(anchor());
    if (!host) return;
    const { win } = host;
    const place = () => {
      const target = anchor();
      const surface = ref.current;
      if (!target || !surface) return;
      const box = surface.getBoundingClientRect();
      setLayout(
        placeHint({
          trigger: target.getBoundingClientRect(),
          surface: { width: box.width, height: box.height },
          viewport: { width: win.innerWidth, height: win.innerHeight },
          gap: HINT_GAP_PX,
          margin: POPOVER_VIEWPORT_MARGIN,
          ...(order ? { order } : {}),
        }),
      );
    };
    // Measured once per content and screen size, never while only following the trigger.
    const fit = () => {
      if (kind !== 'preview' && ref.current) fitToWords(ref.current);
    };
    const refit = () => {
      fit();
      place();
    };
    refit();
    win.addEventListener('scroll', place, true);
    win.addEventListener('resize', refit);
    // A trigger can move without a scroll or a resize (a control on the canvas, as the canvas pans or
    // zooms): while open, the hint follows it, re-placing only on a frame where the trigger's box changed.
    // The loop sleeps after HINT_FOLLOW_IDLE_FRAMES still frames, and any input that can move the canvas
    // (a wheel, a pointer, a key) wakes it, so a hint left open costs nothing while nothing moves.
    let last = '';
    let idle = 0;
    let frame = 0;
    const follow = () => {
      const box = anchor()?.getBoundingClientRect();
      const key = box ? `${box.left},${box.top},${box.width},${box.height}` : '';
      if (key !== last) {
        if (last) place();
        last = key;
        idle = 0;
      } else idle += 1;
      frame = idle < HINT_FOLLOW_IDLE_FRAMES ? win.requestAnimationFrame(follow) : 0;
    };
    const wake = () => {
      idle = 0;
      if (!frame) frame = win.requestAnimationFrame(follow);
    };
    wake();
    const WAKE_EVENTS = ['wheel', 'pointermove', 'pointerup', 'keydown'] as const;
    for (const type of WAKE_EVENTS)
      win.addEventListener(type, wake, { capture: true, passive: true });
    return () => {
      if (frame) win.cancelAnimationFrame(frame);
      for (const type of WAKE_EVENTS) win.removeEventListener(type, wake, { capture: true });
      win.removeEventListener('scroll', place, true);
      win.removeEventListener('resize', refit);
    };
  }, [anchor, children, kind, order]);

  const host = hintHost(anchor());
  if (!host) return null;
  return createPortal(
    <div
      ref={ref}
      id={id}
      role="tooltip"
      data-hint={kind}
      {...(passThrough ? {} : surfaceProps)}
      className={`${passThrough ? 'pointer-events-none' : 'pointer-events-auto'} fixed z-[var(--z-hint)] animate-fade-in motion-reduce:animate-none ${SURFACE[kind]}`}
      style={
        layout
          ? { left: layout.left, top: layout.top }
          : { left: -9999, top: -9999, visibility: 'hidden' }
      }
    >
      {children}
      {layout ? <Arrow placement={layout.placement} offset={layout.arrowOffset} /> : null}
    </div>,
    host.doc.body,
  );
}

// A rotated square half-tucked under the surface, pointing at the trigger, in the card's own colours.
// Only the two outward edges carry a border, so it merges with the box.
function Arrow({ placement, offset }: { placement: HintPlacement; offset: number }) {
  const half = HINT_ARROW_PX / 2;
  // Literal class strings: Tailwind only generates classes it can read.
  const edges: Record<HintPlacement, { style: CSSProperties; border: string }> = {
    top: { style: { bottom: -half, left: offset - half }, border: 'border-r border-b' },
    bottom: { style: { top: -half, left: offset - half }, border: 'border-l border-t' },
    right: { style: { left: -half, top: offset - half }, border: 'border-l border-b' },
    left: { style: { right: -half, top: offset - half }, border: 'border-r border-t' },
  };
  const edge = edges[placement];
  return (
    <span
      aria-hidden
      className={`absolute border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800 ${edge.border}`}
      style={{
        ...edge.style,
        width: HINT_ARROW_PX,
        height: HINT_ARROW_PX,
        transform: 'rotate(45deg)',
      }}
    />
  );
}
