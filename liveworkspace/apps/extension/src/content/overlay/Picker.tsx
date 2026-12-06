// Capture's first step (extension.md "Capture"): the page dims, the person drags an area with its size showing as
// they go, or presses Enter for the whole visible page; Escape leaves.
import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { Kbd } from '../../ui/Button';
import { isDrag, rectBetween, sizeLabel, type Point, type Rect } from './crop';

type Props = { onPick: (area: Rect | null) => void; onCancel: () => void };

export function Picker({ onPick, onCancel }: Props) {
  const layer = useRef<HTMLDivElement>(null);
  const [start, setStart] = useState<Point | null>(null);
  const [area, setArea] = useState<Rect | null>(null);
  useEffect(() => layer.current?.focus(), []);

  const bounds = () => ({ w: window.innerWidth, h: window.innerHeight });
  const down = (e: PointerEvent) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const p = { x: e.clientX, y: e.clientY };
    setStart(p);
    setArea({ ...p, w: 0, h: 0 });
  };
  const move = (e: PointerEvent) => {
    if (start) setArea(rectBetween(start, { x: e.clientX, y: e.clientY }, bounds()));
  };
  const up = (e: PointerEvent) => {
    if (!start) return;
    const r = rectBetween(start, { x: e.clientX, y: e.clientY }, bounds());
    setStart(null);
    // A click, not a drag: keep waiting for an area.
    if (isDrag(r)) onPick(r);
    else setArea(null);
  };

  const showing = area && isDrag(area) ? area : null;
  // The size readout sits above the area, or inside it at the very top of the page.
  const labelTop = showing ? (showing.y > 30 ? showing.y - 28 : showing.y + 6) : 0;

  return (
    <div
      ref={layer}
      tabIndex={-1}
      role="application"
      aria-label="Drag to capture an area. Enter captures the whole visible page. Escape cancels."
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          onCancel();
        } else if (e.key === 'Enter') {
          e.preventDefault();
          onPick(null);
        }
      }}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      className="pointer-events-auto fixed inset-0 cursor-crosshair outline-none select-none"
    >
      {showing ? (
        <>
          {/* Everything dims but the area: one shadow round it rather than four panes. */}
          <div
            className="absolute border-2 border-white"
            style={{
              left: showing.x,
              top: showing.y,
              width: showing.w,
              height: showing.h,
              boxShadow: '0 0 0 1px rgba(15,23,42,0.4), 0 0 0 100vmax rgba(15,23,42,0.5)',
            }}
          />
          <span
            className="absolute rounded-md bg-slate-900 px-2 py-1 text-[11px] font-semibold text-white tabular-nums"
            style={{ left: showing.x - 2, top: labelTop }}
            aria-live="polite"
          >
            {sizeLabel(showing)}
          </span>
        </>
      ) : (
        <div className="absolute inset-0 bg-slate-900/50" />
      )}
      {!start && (
        <div className="absolute top-5 left-1/2 flex -translate-x-1/2 items-center gap-2.5 rounded-full bg-slate-900 py-2 pr-2.5 pl-4 text-[13px] font-medium text-white shadow-lg">
          Drag to capture an area
          <span className="text-slate-400">·</span>
          <span className="inline-flex items-center gap-1.5">
            <Kbd>Enter</Kbd> Whole Page
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Kbd>Esc</Kbd> Cancel
          </span>
        </div>
      )}
    </div>
  );
}
