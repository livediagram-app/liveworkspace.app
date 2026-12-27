'use client';

// The square logo's crop step (liveworkspace/docs/specs/003-accounts/accounts.md "The team's logo"): the picked picture
// in a square stage, dragged to move it (a pointer, a finger, or the arrow keys once the stage has focus) and zoomed
// with the slider, its − and + buttons, the wheel or the + and − keys, down past edge to edge to leave room around it.
// Beside them, Padding sets that room in one press and Background what fills the square behind the picture
// (accounts.md "Padding and background"), with a word when a transparent mark would be hard to see in a theme. The
// corners a logo's rounded tile leaves out are shaded, so what shows is what the badge will show. CropPreview draws the
// same crop at any size, live, with no encoding while the picture moves.

import { useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { Button, SegmentedToggle, type SegmentedOption } from '@liveworkspace/ui';
import {
  MAX_ZOOM,
  PADDINGS,
  drawRect,
  minZoom,
  moveCrop,
  paddedCrop,
  paddingOf,
  zoomCrop,
  type Crop,
  type CropPicture,
  type LogoFill,
  type PaddingId,
} from './crop';
import { WHITE, contrastProblem, sampledColour, type LogoLook } from './look';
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

/** Where the picture is transparent with nothing behind it: a checkerboard, light or dark with the theme. */
export const CHECKERBOARD =
  'bg-[image:repeating-conic-gradient(#e2e8f0_0_25%,#fff_0_50%)] [background-size:16px_16px] dark:bg-[image:repeating-conic-gradient(#334155_0_25%,#1e293b_0_50%)]';

/** The square's ground: the checkerboard for Transparent, else the fill. */
const groundOf = (fill: LogoFill) =>
  fill
    ? { className: '', style: { backgroundColor: fill } }
    : { className: CHECKERBOARD, style: {} };

const PADDING_OPTIONS: readonly SegmentedOption<PaddingId | 'custom'>[] = PADDINGS.map((p) => ({
  value: p.id,
  label: p.label,
  description:
    p.share === 0
      ? 'The whole logo, edge to edge'
      : `The whole logo, ${Math.round(p.share * 100)}% of the square clear on each side`,
}));

type FillKind = 'transparent' | 'white' | 'colour';

const kindOf = (fill: LogoFill): FillKind =>
  fill === null ? 'transparent' : fill === WHITE ? 'white' : 'colour';

const SWATCH = 'block size-3.5 rounded-[4px] ring-1 ring-slate-900/15 dark:ring-white/25';

const LABEL = 'text-xs font-medium text-slate-600 dark:text-slate-300';

const ZOOM_BUTTON =
  'relative touch-target inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-slate-600 transition-colors duration-micro hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand-500 disabled:cursor-not-allowed disabled:opacity-40 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-slate-100';

export function SquareLogoCropper({
  src,
  picture,
  crop,
  onCrop,
  label,
  fill,
  onFill,
  look,
}: {
  /** The picked picture's URL (an object URL). */
  src: string;
  picture: CropPicture;
  crop: Crop;
  onCrop: (next: Crop) => void;
  /** What the stage is called to a screen reader ("Crop Northwind's logo"). */
  label: string;
  /** What fills the square behind the picture, and its change. */
  fill: LogoFill;
  onFill: (next: LogoFill) => void;
  /** The picture's look: the Colour swatch's sampled colour and the contrast check. */
  look: LogoLook;
}) {
  const drag = useRef<{ id: number; x: number; y: number } | null>(null);
  const hintId = useId();
  const rect = drawRect(picture, CROP_STAGE, crop, CROP_STAGE);
  const least = minZoom(picture);
  // The Colour step's colour, kept while White or Transparent is chosen: the edge's, or one picked in the well.
  const [colour, setColour] = useState(() =>
    kindOf(fill) === 'colour' ? fill! : sampledColour(look),
  );
  const fillKind = kindOf(fill);
  const swatch = fillKind === 'colour' ? fill! : colour;
  const problem = contrastProblem(look, fill);
  const ground = groundOf(fill);
  const fillOptions: readonly SegmentedOption<FillKind>[] = [
    {
      value: 'transparent',
      label: 'Transparent',
      description: 'Nothing behind the logo: the page shows through',
      logo: <span className={`${SWATCH} ${CHECKERBOARD}`} style={{ backgroundSize: '7px 7px' }} />,
    },
    {
      value: 'white',
      label: 'White',
      description: 'White behind the logo, in both themes',
      logo: <span className={`${SWATCH} bg-white`} />,
    },
    {
      value: 'colour',
      label: 'Colour',
      description: 'A colour behind the logo, from its edge or picked',
      logo: <span className={SWATCH} style={{ backgroundColor: swatch }} />,
    },
  ];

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
      // A sideways swipe zooms neither way.
      if (e.deltaY === 0) return;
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
        data-logo-fill={fill ?? 'transparent'}
        style={{ width: CROP_STAGE, height: CROP_STAGE, ...ground.style }}
        className={`relative shrink-0 cursor-grab touch-none select-none overflow-hidden rounded-2xl ring-1 ring-slate-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 active:cursor-grabbing dark:ring-slate-600 ${ground.className}`}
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
      <div className="flex w-full max-w-72 items-center gap-1.5">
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
      <div className="flex w-full max-w-72 flex-col gap-1.5" data-logo-padding="">
        <span aria-hidden className={LABEL}>
          Padding
        </span>
        <SegmentedToggle
          label="Padding"
          fill
          options={PADDING_OPTIONS}
          value={paddingOf(picture, crop) ?? 'custom'}
          onChange={(id) => {
            if (id !== 'custom') onCrop(paddedCrop(picture, CROP_STAGE, id));
          }}
        />
      </div>
      <div className="flex w-full max-w-72 flex-col gap-1.5" data-logo-background="">
        <span aria-hidden className={LABEL}>
          Background
        </span>
        <span className="flex items-center gap-2">
          <SegmentedToggle
            label="Background"
            fill
            className="min-w-0 flex-1"
            options={fillOptions}
            value={fillKind}
            onChange={(kind) =>
              onFill(kind === 'transparent' ? null : kind === 'white' ? WHITE : colour)
            }
          />
          {fillKind === 'colour' ? (
            <input
              type="color"
              aria-label="Background Colour"
              value={swatch}
              onChange={(e) => {
                const next = e.currentTarget.value;
                setColour(next);
                onFill(next);
              }}
              className="relative touch-target size-8 shrink-0 cursor-pointer appearance-none rounded-md border border-slate-200 bg-white p-0.5 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand-500 dark:border-slate-600 dark:bg-slate-800 [&::-moz-color-swatch]:rounded [&::-moz-color-swatch]:border-0 [&::-webkit-color-swatch-wrapper]:p-0 [&::-webkit-color-swatch]:rounded [&::-webkit-color-swatch]:border-0"
            />
          ) : null}
        </span>
        {problem ? (
          <span
            role="status"
            data-logo-contrast={problem.theme}
            className="flex items-center gap-2 rounded-lg bg-amber-50 py-1.5 pl-2.5 pr-1.5 text-[12px] leading-4 text-amber-900 dark:bg-amber-500/10 dark:text-amber-200"
          >
            <span className="min-w-0 flex-1">
              {problem.theme === 'dark'
                ? 'This logo is dark, so it will be hard to see in dark mode.'
                : 'This logo is light, so it will be hard to see in light mode.'}
            </span>
            <Button size="xs" variant="secondary" onClick={() => onFill(problem.fix)}>
              {problem.theme === 'dark' ? 'Use White' : 'Use Dark'}
            </Button>
          </span>
        ) : null}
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
  fill = null,
}: {
  src: string;
  picture: CropPicture;
  crop: Crop;
  size: SquareLogoSize;
  /** What fills the square behind the picture: none shows the surface through, as the saved logo will. */
  fill?: LogoFill;
}) {
  const rect = drawRect(picture, CROP_STAGE, crop, PREVIEW_PX[size]);
  return (
    <span
      aria-hidden
      data-logo-preview={String(size)}
      style={fill ? { backgroundColor: fill } : undefined}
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
