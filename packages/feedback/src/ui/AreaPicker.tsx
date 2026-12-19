'use client';

// Capturing part of the screen (liveworkspace/docs/specs/007-community/feedback.md "Capturing part of the screen"): a
// dimmed overlay over the whole page; a drag chooses an area, which shows undimmed in a frame with its size beside it.
// The toolbar sits on one line at the bottom centre, never wrapping: the hint, then Cancel, Whole Screen and Use This
// Area, in that order. Escape cancels, Enter uses the area. Touch drags as a mouse does. Portalled to the body, worn
// with the feedback attribute so no capture ever holds it.
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { createPortal } from 'react-dom';
import { lucideGlyph } from '@liveworkspace/ui';
import { lucideShieldCheck } from '@liveworkspace/icons/lucide';
import { FEEDBACK_UI_ATTR, type CaptureArea } from './capture';

// A drag shorter than this either way chooses nothing (COM5).
export const AREA_MIN_PX = 8;

const ShieldIcon = lucideGlyph(lucideShieldCheck, 16);

type Point = { x: number; y: number };

/** The area between two points, whichever way the drag went, clamped to the window. */
export function areaBetween(
  a: Point,
  b: Point,
  view: { width: number; height: number },
): CaptureArea {
  const clampX = (v: number) => Math.min(Math.max(v, 0), view.width);
  const clampY = (v: number) => Math.min(Math.max(v, 0), view.height);
  const x0 = clampX(Math.min(a.x, b.x));
  const y0 = clampY(Math.min(a.y, b.y));
  const x1 = clampX(Math.max(a.x, b.x));
  const y1 = clampY(Math.max(a.y, b.y));
  return { x: x0, y: y0, width: x1 - x0, height: y1 - y0 };
}

const chosen = (area: CaptureArea | null): area is CaptureArea =>
  !!area && area.width >= AREA_MIN_PX && area.height >= AREA_MIN_PX;

const BTN =
  'inline-flex h-10 shrink-0 cursor-pointer items-center justify-center whitespace-nowrap rounded-[10px] px-3.5 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 max-sm:h-11 max-sm:px-3';
const CANCEL = `${BTN} text-slate-800 hover:bg-slate-100 dark:text-slate-100 dark:hover:bg-slate-800`;
const WHOLE = `${BTN} border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800`;
const USE = `${BTN} bg-brand-700 px-4 font-semibold text-white hover:bg-brand-800 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-brand-500 dark:hover:bg-brand-400`;

export function AreaPicker({
  onUse,
  onWholeScreen,
  onCancel,
}: {
  onUse: (area: CaptureArea) => void;
  onWholeScreen: () => void;
  onCancel: () => void;
}) {
  const [area, setArea] = useState<CaptureArea | null>(null);
  const start = useRef<Point | null>(null);
  const firstButton = useRef<HTMLButtonElement>(null);
  const areaRef = useRef(area);
  useLayoutEffect(() => {
    areaRef.current = area;
  }, [area]);

  // The keys, ahead of the page's own shortcuts: Escape cancels, Enter uses the chosen area.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onCancel();
      } else if (e.key === 'Enter' && chosen(areaRef.current)) {
        e.preventDefault();
        e.stopPropagation();
        onUse(areaRef.current);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onCancel, onUse]);

  useEffect(() => {
    firstButton.current?.focus({ preventScroll: true });
  }, []);

  const view = () => ({ width: window.innerWidth, height: window.innerHeight });

  const down = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    start.current = { x: e.clientX, y: e.clientY };
    setArea(null);
  };
  const move = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!start.current) return;
    setArea(areaBetween(start.current, { x: e.clientX, y: e.clientY }, view()));
  };
  const up = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!start.current) return;
    const next = areaBetween(start.current, { x: e.clientX, y: e.clientY }, view());
    start.current = null;
    setArea(chosen(next) ? next : null);
  };

  const shown = chosen(area) ? area : null;
  // The size sits under the frame, or over it when the frame reaches the foot.
  const sizeBelow = shown ? shown.y + shown.height + 36 < window.innerHeight - 96 : true;

  return createPortal(
    <div
      {...{ [FEEDBACK_UI_ATTR]: '' }}
      role="dialog"
      aria-modal="true"
      aria-label="Capture Part of the Screen"
      className="fixed inset-0 z-[2147483000] select-none"
    >
      <div
        data-feedback-area-surface=""
        className={`absolute inset-0 cursor-crosshair touch-none ${shown ? '' : 'bg-slate-950/50'}`}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={() => {
          start.current = null;
        }}
      >
        {shown ? (
          <>
            <div
              data-feedback-area=""
              className="pointer-events-none absolute rounded-xl border-2 border-white shadow-[0_0_0_1px_var(--color-brand-600),0_0_0_9999px_rgb(2_6_23/0.5)]"
              style={{ left: shown.x, top: shown.y, width: shown.width, height: shown.height }}
            >
              <span className="absolute -left-[7px] -top-[7px] size-3 rounded-full border-2 border-brand-600 bg-white" />
              <span className="absolute -bottom-[7px] -right-[7px] size-3 rounded-full border-2 border-brand-600 bg-white" />
            </div>
            <span
              aria-live="polite"
              className="pointer-events-none absolute rounded-md bg-slate-900 px-2 py-1 text-xs font-medium tabular-nums text-white dark:bg-slate-100 dark:text-slate-900"
              style={{
                left: shown.x,
                top: sizeBelow ? shown.y + shown.height + 8 : Math.max(8, shown.y - 32),
              }}
            >
              {Math.round(shown.width)} × {Math.round(shown.height)}
            </span>
          </>
        ) : null}
      </div>
      <div
        role="toolbar"
        aria-label="Capture"
        className="absolute bottom-8 left-1/2 flex w-max max-w-[calc(100vw-1rem)] -translate-x-1/2 flex-nowrap items-center gap-2 whitespace-nowrap rounded-[14px] bg-white p-2 shadow-[0_12px_40px_rgb(0_0_0/0.3)] max-sm:bottom-[max(1rem,env(safe-area-inset-bottom))] dark:bg-slate-900 dark:ring-1 dark:ring-slate-700"
      >
        <span className="flex items-center gap-2 pl-1.5 pr-2 text-[13px] text-slate-700 max-sm:hidden dark:text-slate-200">
          <ShieldIcon className="shrink-0 text-emerald-700 dark:text-emerald-400" />
          <span className="max-md:hidden">Drag to choose an area. Text in it is blocked out.</span>
          <span className="md:hidden">Drag to choose an area.</span>
        </span>
        <button ref={firstButton} type="button" className={CANCEL} onClick={onCancel}>
          Cancel
        </button>
        <button type="button" className={WHOLE} onClick={onWholeScreen}>
          Whole Screen
        </button>
        <button
          type="button"
          className={USE}
          disabled={!shown}
          onClick={() => {
            if (shown) onUse(shown);
          }}
        >
          Use This Area
        </button>
      </div>
    </div>,
    document.body,
  );
}
