// The popup's size, the person's to choose (extension.md "Toolbar popup"): drag either bottom corner, double-click it
// for the default again. Kept in this browser's localStorage, read before the first paint so the popup never jumps.
// The browser caps a popup at 800 by 600.
import { useCallback, useRef, useState } from 'react';

export type Size = { w: number; h: number };

export const DEFAULT_SIZE: Size = { w: 800, h: 584 };
export const MIN_SIZE: Size = { w: 520, h: 400 };
export const MAX_SIZE: Size = { w: 800, h: 600 };
const KEY = 'lw-popup-size';

export const clampSize = ({ w, h }: Size): Size => ({
  w: Math.round(Math.min(MAX_SIZE.w, Math.max(MIN_SIZE.w, w))),
  h: Math.round(Math.min(MAX_SIZE.h, Math.max(MIN_SIZE.h, h))),
});

function readSize(): Size {
  try {
    const held = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Size> | null;
    if (held && typeof held.w === 'number' && typeof held.h === 'number')
      return clampSize({ w: held.w, h: held.h });
  } catch {
    // Unreadable: the default.
  }
  return DEFAULT_SIZE;
}

export function usePopupSize() {
  const [size, setSize] = useState(readSize);
  const save = useCallback((next: Size) => {
    const kept = clampSize(next);
    setSize(kept);
    try {
      localStorage.setItem(KEY, JSON.stringify(kept));
    } catch {
      // Unavailable: this popup keeps it until it closes.
    }
  }, []);
  return { size, save };
}

/**
 * A corner to drag. `side` says which way the width grows: the browser pins the popup by its toolbar button, so a left
 * corner widens as it moves left. Screen coordinates, since the window itself moves while it resizes.
 */
export function ResizeGrip({
  side,
  size,
  onResize,
}: {
  side: 'left' | 'right';
  size: Size;
  onResize: (next: Size) => void;
}) {
  const from = useRef<{ x: number; y: number; size: Size } | null>(null);
  const dir = side === 'left' ? -1 : 1;
  return (
    <div
      role="separator"
      aria-label="Resize"
      aria-orientation="horizontal"
      aria-valuenow={size.w}
      aria-valuemin={MIN_SIZE.w}
      aria-valuemax={MAX_SIZE.w}
      tabIndex={0}
      onPointerDown={(e) => {
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        from.current = { x: e.screenX, y: e.screenY, size };
      }}
      onPointerMove={(e) => {
        const start = from.current;
        if (!start) return;
        onResize({
          w: start.size.w + dir * (e.screenX - start.x),
          h: start.size.h + (e.screenY - start.y),
        });
      }}
      onPointerUp={() => (from.current = null)}
      onPointerCancel={() => (from.current = null)}
      onDoubleClick={() => onResize(DEFAULT_SIZE)}
      onKeyDown={(e) => {
        const step = e.shiftKey ? 40 : 10;
        const moves: Record<string, Size> = {
          ArrowLeft: { w: size.w + dir * -step, h: size.h },
          ArrowRight: { w: size.w + dir * step, h: size.h },
          ArrowUp: { w: size.w, h: size.h - step },
          ArrowDown: { w: size.w, h: size.h + step },
        };
        const next = moves[e.key];
        if (!next) return;
        e.preventDefault();
        onResize(next);
      }}
      className={`absolute bottom-0 z-40 size-4 touch-none text-slate-300 outline-none hover:text-slate-500 focus-visible:text-slate-700 dark:text-slate-600 dark:hover:text-slate-400 ${
        side === 'left' ? 'left-0 cursor-nesw-resize' : 'right-0 cursor-nwse-resize'
      }`}
    >
      <svg
        viewBox="0 0 16 16"
        aria-hidden="true"
        className={`size-4 ${side === 'left' ? '-scale-x-100' : ''}`}
      >
        <path
          d="M14 7 7 14M14 11l-3 3"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          fill="none"
        />
      </svg>
    </div>
  );
}
