'use client';

// The picture's viewport in Compare Versions (docs/specs/013-workspace/compare-versions.md "The view"; blueprint CV7,
// CV20): the picture and its marks on one stage that pans (a drag, the wheel, two fingers) and zooms (Ctrl or Cmd with
// the wheel, a pinch, the + and − buttons), opening fitted. A pan or zoom moves one transform and sets the marks'
// `--compare-ci`; the picture's SVG and the marks are memoised, so nothing is redrawn.
import {
  memo,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type Ref,
} from 'react';
import { sanitizedHtml } from '@liveworkspace/trusted-types/sanitize';
import { htmlProps } from '@livediagram/ui';
import { Button } from '@liveworkspace/ui';
import type { Box, CompareEntry } from './compare-model';
import type { ComparePicture } from './compare-picture';
import { CompareMarks } from './CompareMarks';

export const COMPARE_ZOOM_MIN = 0.1;
export const COMPARE_ZOOM_MAX = 4;
// How much of the viewport a fitted picture fills.
const FIT_SHARE = 0.92;
// One + or − press.
const ZOOM_STEP = 1.25;

type View = { x: number; y: number; z: number };

// `over`: what lies over the picture's foot (the list's sheet on a phone); the box is centred in what it leaves showing.
export type CompareStageHandle = {
  centreOn: (box: Box, over?: HTMLElement | null) => void;
  fit: () => void;
};

const clamp = (z: number) => Math.min(COMPARE_ZOOM_MAX, Math.max(COMPARE_ZOOM_MIN, z));

/** The view that shows `box` (tab units, inside `picture`) centred in a viewport, zoomed out only if it needs to be. */
export function viewCentredOn(
  box: Box,
  viewport: { width: number; height: number },
  origin: { x: number; y: number },
  z: number,
): View {
  const fits = Math.min(
    (viewport.width * 0.8) / Math.max(1, box.width),
    (viewport.height * 0.8) / Math.max(1, box.height),
  );
  const zoom = clamp(Math.min(z, fits));
  const cx = box.x + box.width / 2 - origin.x;
  const cy = box.y + box.height / 2 - origin.y;
  return { x: viewport.width / 2 - cx * zoom, y: viewport.height / 2 - cy * zoom, z: zoom };
}

/** The view that shows the whole picture, centred. */
export function viewFitted(
  size: { width: number; height: number },
  viewport: { width: number; height: number },
): View {
  const z = clamp(
    Math.min(
      (viewport.width * FIT_SHARE) / Math.max(1, size.width),
      (viewport.height * FIT_SHARE) / Math.max(1, size.height),
    ),
  );
  return {
    x: (viewport.width - size.width * z) / 2,
    y: (viewport.height - size.height * z) / 2,
    z,
  };
}

const Picture = memo(function Picture({ svg }: { svg: string }) {
  return (
    <div
      data-compare-picture=""
      className="pointer-events-none absolute left-0 top-0 [&>svg]:block"
      {...htmlProps(sanitizedHtml(svg))}
    />
  );
});

export function CompareStage({
  picture,
  entries,
  selectedId,
  label,
  ref,
}: {
  picture: ComparePicture;
  entries: readonly CompareEntry[];
  selectedId: string | null;
  label: string;
  ref?: Ref<CompareStageHandle>;
}) {
  const viewport = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<View>({ x: 0, y: 0, z: 1 });
  const vb = picture.viewBox;
  const size = useCallback(() => {
    const el = viewport.current;
    return { width: el?.clientWidth || 800, height: el?.clientHeight || 600 };
  }, []);
  const fit = useCallback(
    () => setView(viewFitted({ width: vb.width, height: vb.height }, size())),
    [vb.width, vb.height, size],
  );
  // Fitted as it opens, and again whenever another pair of points draws a picture of another size.
  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- the fit is measured off the viewport after it lays out
    fit();
  }, [fit]);
  useImperativeHandle(
    ref,
    () => ({
      fit,
      centreOn: (box, over) => {
        const seen = size();
        const stage = viewport.current?.getBoundingClientRect();
        const lid = over?.getBoundingClientRect();
        // Covered only where it lies across the picture, not beside it (the desktop list).
        if (stage && lid && lid.left < stage.right && lid.right > stage.left)
          seen.height = Math.max(1, seen.height - Math.max(0, stage.bottom - lid.top));
        setView((v) => viewCentredOn(box, seen, vb, v.z));
      },
    }),
    [fit, size, vb],
  );

  const zoomAt = useCallback((factor: number, px: number, py: number) => {
    setView((v) => {
      const z = clamp(v.z * factor);
      return { z, x: px - (px - v.x) * (z / v.z), y: py - (py - v.y) * (z / v.z) };
    });
  }, []);

  // The wheel pans, and with Ctrl or Cmd (a trackpad's pinch) zooms at the pointer; not passive, so the page stays.
  useEffect(() => {
    const el = viewport.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      if (e.ctrlKey || e.metaKey) {
        zoomAt(Math.exp(-e.deltaY * 0.01), e.clientX - rect.left, e.clientY - rect.top);
      } else {
        setView((v) => ({ ...v, x: v.x - e.deltaX, y: v.y - e.deltaY }));
      }
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [zoomAt]);

  // A drag pans; two fingers pinch.
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
  };
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const was = pointers.current.get(e.pointerId);
    if (!was) return;
    const now = { x: e.clientX, y: e.clientY };
    if (pointers.current.size === 2) {
      const other = [...pointers.current.entries()].find(([id]) => id !== e.pointerId)![1];
      const before = Math.hypot(was.x - other.x, was.y - other.y);
      const after = Math.hypot(now.x - other.x, now.y - other.y);
      const rect = e.currentTarget.getBoundingClientRect();
      if (before > 0)
        zoomAt(after / before, (now.x + other.x) / 2 - rect.left, (now.y + other.y) / 2 - rect.top);
    } else {
      setView((v) => ({ ...v, x: v.x + now.x - was.x, y: v.y + now.y - was.y }));
    }
    pointers.current.set(e.pointerId, now);
  };
  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    pointers.current.delete(e.pointerId);
  };

  const centre = () => {
    const s = size();
    return [s.width / 2, s.height / 2] as const;
  };
  return (
    <div
      ref={viewport}
      data-compare-stage=""
      role="img"
      aria-label={label}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      className="relative h-full w-full cursor-grab touch-none select-none overflow-hidden bg-slate-100 active:cursor-grabbing dark:bg-slate-950"
    >
      <div
        data-compare-zoom={Math.round(view.z * 100)}
        className="absolute left-0 top-0 origin-top-left"
        style={
          {
            width: vb.width,
            height: vb.height,
            transform: `translate(${view.x}px, ${view.y}px) scale(${view.z})`,
            '--compare-ci': String(1 / view.z),
          } as React.CSSProperties
        }
      >
        <Picture svg={picture.svg} />
        <CompareMarks
          entries={entries}
          viewBox={vb}
          surface={picture.surface}
          paper={picture.paper}
          selectedId={selectedId}
        />
      </div>
      <div className="absolute bottom-3 left-3 flex items-center gap-1 rounded-lg border border-slate-200 bg-white/95 p-1 shadow-sm dark:border-slate-700 dark:bg-slate-900/95">
        <Button
          variant="ghost"
          size="xs"
          aria-label="Zoom out"
          onClick={() => zoomAt(1 / ZOOM_STEP, ...centre())}
        >
          −
        </Button>
        <span className="min-w-10 text-center text-xs tabular-nums text-slate-600 dark:text-slate-300">
          {Math.round(view.z * 100)}%
        </span>
        <Button
          variant="ghost"
          size="xs"
          aria-label="Zoom in"
          onClick={() => zoomAt(ZOOM_STEP, ...centre())}
        >
          +
        </Button>
        <Button variant="ghost" size="xs" onClick={fit}>
          Fit
        </Button>
      </div>
    </div>
  );
}
