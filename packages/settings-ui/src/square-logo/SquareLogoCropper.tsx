'use client';

// The square logo's crop step (liveworkspace/docs/specs/003-accounts/accounts.md "The team's logo"): the picked picture
// in a square stage, dragged to move it (a pointer, a finger, or the arrow keys once the stage has focus) and zoomed
// with the slider, its − and + buttons, the wheel or the + and − keys. The corners a logo's rounded tile leaves out are
// shaded, so what shows is what the badge will show. CropPreview draws the same crop at any size, live, with no
// encoding while the picture moves.

import { useEffect, useId, useRef, type KeyboardEvent, type PointerEvent } from 'react';
import {
  MAX_ZOOM,
  drawRect,
  minZoom,
  moveCrop,
  zoomCrop,
  type Crop,
  type CropPicture,
} from './crop';
import { SQUARE_LOGO_LOOK, type SquareLogoSize } from './SquareLogo';

/** The stage's side, in CSS pixels: fits a 320 px phone's dialog. */
export const CROP_STAGE = 240;

const ZOOM_STEP = 0.1;
const NUDGE = 4;

function Glyph({ plus }: { plus?: boolean }) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden className="size-4" fill="none" stroke="currentColor">
      <path d="M3.5 8h9" strokeWidth="1.6" strokeLinecap="round" />
      {plus ? <path d="M8 3.5v9" strokeWidth="1.6" strokeLinecap="round" /> : null}
    </svg>
  );
}

const ZOOM_BUTTON =
  'relative touch-target inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-slate-600 transition-colors duration-micro hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand-500 disabled:cursor-not-allowed disabled:opacity-40 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-slate-100';

export function SquareLogoCropper({
  src,
  picture,
  crop,
  onCrop,
  label,
}: {
  /** The picked picture's URL (an object URL). */
  src: string;
  picture: CropPicture;
  crop: Crop;
  onCrop: (next: Crop) => void;
  /** What the stage is called to a screen reader ("Crop Northwind's logo"). */
  label: string;
}) {
  const drag = useRef<{ id: number; x: number; y: number } | null>(null);
  const hintId = useId();
  const rect = drawRect(picture, CROP_STAGE, crop, CROP_STAGE);
  const least = minZoom(picture);

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const from = drag.current;
    if (!from || from.id !== e.pointerId) return;
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
    onCrop(moveCrop(picture, CROP_STAGE, crop, e.clientX - from.x, e.clientY - from.y));
  };
  const endDrag = (e: PointerEvent<HTMLDivElement>) => {
    if (drag.current?.id === e.pointerId) drag.current = null;
  };
  // The wheel zooms, and only zooms: React's wheel listener is passive, so it is added here, not passive, to keep the
  // page behind the dialog from scrolling too. It reads the latest crop through a ref kept after each render, added once.
  const stageRef = useRef<HTMLDivElement>(null);
  const latest = useRef({ picture, crop, onCrop });
  useEffect(() => {
    latest.current = { picture, crop, onCrop };
  });
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const { picture, crop, onCrop } = latest.current;
      const box = stage.getBoundingClientRect();
      const at = { x: e.clientX - box.left, y: e.clientY - box.top };
      onCrop(zoomCrop(picture, CROP_STAGE, crop, crop.zoom * (e.deltaY < 0 ? 1.08 : 1 / 1.08), at));
    };
    stage.addEventListener('wheel', onWheel, { passive: false });
    return () => stage.removeEventListener('wheel', onWheel);
  }, []);
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? NUDGE * 4 : NUDGE;
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [step, 0],
      ArrowRight: [-step, 0],
      ArrowUp: [0, step],
      ArrowDown: [0, -step],
    };
    const move = moves[e.key];
    if (move) {
      e.preventDefault();
      onCrop(moveCrop(picture, CROP_STAGE, crop, move[0], move[1]));
    } else if (e.key === '+' || e.key === '=') {
      e.preventDefault();
      onCrop(zoomCrop(picture, CROP_STAGE, crop, crop.zoom + ZOOM_STEP));
    } else if (e.key === '-' || e.key === '_') {
      e.preventDefault();
      onCrop(zoomCrop(picture, CROP_STAGE, crop, crop.zoom - ZOOM_STEP));
    }
  };

  return (
    <div className="flex flex-col items-center gap-3" data-logo-cropper="">
      <div
        role="group"
        aria-label={label}
        aria-roledescription="crop area"
        aria-describedby={hintId}
        ref={stageRef}
        tabIndex={0}
        data-logo-crop-stage=""
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onKeyDown={onKeyDown}
        style={{ width: CROP_STAGE, height: CROP_STAGE }}
        className="relative shrink-0 cursor-grab touch-none select-none overflow-hidden rounded-2xl bg-white ring-1 ring-slate-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 active:cursor-grabbing dark:ring-slate-600"
      >
        <img
          src={src}
          alt=""
          aria-hidden
          draggable={false}
          className="pointer-events-none absolute max-w-none"
          style={{ left: rect.x, top: rect.y, width: rect.width, height: rect.height }}
        />
        {/* The badge's rounded corners: what falls outside them is shaded, the square's edge drawn over it. */}
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 rounded-[28%] shadow-[0_0_0_120px_rgba(15,23,42,0.38)] ring-2 ring-white/90"
        />
      </div>
      <p id={hintId} className="sr-only">
        Drag the picture, or use the arrow keys, to move it. Use the plus and minus keys to zoom.
      </p>
      <div className="flex w-full max-w-[240px] items-center gap-1.5">
        <button
          type="button"
          aria-label="Zoom Out"
          className={ZOOM_BUTTON}
          disabled={crop.zoom <= least + 1e-6}
          onClick={() => onCrop(zoomCrop(picture, CROP_STAGE, crop, crop.zoom - ZOOM_STEP))}
        >
          <Glyph />
        </button>
        <input
          type="range"
          aria-label="Zoom"
          min={least}
          max={MAX_ZOOM}
          step={0.01}
          value={crop.zoom}
          onChange={(e) =>
            onCrop(zoomCrop(picture, CROP_STAGE, crop, Number(e.currentTarget.value)))
          }
          className="h-1 min-w-0 flex-1 cursor-pointer appearance-none rounded-full bg-slate-200 accent-brand-500 dark:bg-slate-700"
        />
        <button
          type="button"
          aria-label="Zoom In"
          className={ZOOM_BUTTON}
          disabled={crop.zoom >= MAX_ZOOM - 1e-6}
          onClick={() => onCrop(zoomCrop(picture, CROP_STAGE, crop, crop.zoom + ZOOM_STEP))}
        >
          <Glyph plus />
        </button>
      </div>
    </div>
  );
}

const PREVIEW_BOX: Record<SquareLogoSize, string> = {
  16: 'size-4 rounded-[4px]',
  20: 'size-5 rounded-md',
  24: 'size-6 rounded-lg',
  40: 'size-10 rounded-xl',
  56: 'size-14 rounded-2xl',
};

const PREVIEW_PX: Record<SquareLogoSize, number> = { 16: 16, 20: 20, 24: 24, 40: 40, 56: 56 };

/** The crop drawn at `size`, as SquareLogo will draw the saved logo: live while the picture moves. */
export function CropPreview({
  src,
  picture,
  crop,
  size,
}: {
  src: string;
  picture: CropPicture;
  crop: Crop;
  size: SquareLogoSize;
}) {
  const rect = drawRect(picture, CROP_STAGE, crop, PREVIEW_PX[size]);
  return (
    <span
      aria-hidden
      data-logo-preview={String(size)}
      className={`relative block overflow-hidden ${PREVIEW_BOX[size]} ${SQUARE_LOGO_LOOK}`}
    >
      <img
        src={src}
        alt=""
        draggable={false}
        className="pointer-events-none absolute max-w-none"
        style={{ left: rect.x, top: rect.y, width: rect.width, height: rect.height }}
      />
    </span>
  );
}
