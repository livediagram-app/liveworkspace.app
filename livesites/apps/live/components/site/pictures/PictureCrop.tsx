'use client';
// The crop offered for a picture of the wrong shape (docs/specs/040-publishing/publishing.md "Site Pictures"): the shape
// it is shown in as a still frame, the picture dragged under it with a pointer or a finger, or moved with the arrow keys
// once the frame has focus, and zoomed with the slider, the wheel, or + and −. Use This Crop keeps a copy.
import { useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { Button } from '@livesites/ui';
import { PICTURE_NEEDS, type SitePictureKind } from '@livesites/design/site';
import {
  cropZoom,
  panPicture,
  zoomPicture,
  type CropRect,
} from '@liveworkspace/workbench/lib/image-crop-math';
import { CROP_UNITS, cropZoomMax, croppedPart, startCrop } from './crop-picture';
import type { PictureToCrop } from './usePictureIntake';

const NUDGE = 20;
const ZOOM_STEP = 0.1;

const SHAPE_WORDS: Readonly<Record<SitePictureKind, string>> = {
  favicon: 'A favicon is square. Drag the picture to choose the part to show.',
  social: 'Shared links show a wide picture. Drag it to choose the part to show.',
};

export function PictureCrop({
  kind,
  picture,
  busy,
  onUse,
  onCancel,
}: {
  kind: SitePictureKind;
  picture: PictureToCrop;
  busy: boolean;
  onUse: (part: CropRect) => void;
  onCancel: () => void;
}) {
  const [session, setSession] = useState(() => startCrop(kind, picture));
  const stage = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: number; x: number; y: number } | null>(null);
  const hint = useId();
  const most = cropZoomMax(kind, picture);
  const zoom = cropZoom(session);
  const zoomTo = (z: number) => setSession((s) => zoomPicture(s, Math.min(most, z)));
  const { frame, picture: at } = session;
  const share = (n: number, of: number) => `${(n / of) * 100}%`;

  // React's wheel listener is passive: this one is not, so the panel behind doesn't scroll too.
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      if (e.deltaY === 0) return;
      const by = e.deltaY < 0 ? 1.08 : 1 / 1.08;
      setSession((s) => zoomPicture(s, Math.min(most, cropZoom(s) * by)));
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [most]);

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || busy) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const from = drag.current;
    if (!from || from.id !== e.pointerId) return;
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
    const units = CROP_UNITS / (e.currentTarget.clientWidth || CROP_UNITS);
    setSession((s) => panPicture(s, (e.clientX - from.x) * units, (e.clientY - from.y) * units));
  };
  const endDrag = (e: PointerEvent<HTMLDivElement>) => {
    if (drag.current?.id === e.pointerId) drag.current = null;
  };
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (busy) return;
    const step = e.shiftKey ? NUDGE * 4 : NUDGE;
    const move = {
      ArrowLeft: [step, 0],
      ArrowRight: [-step, 0],
      ArrowUp: [0, step],
      ArrowDown: [0, -step],
    }[e.key];
    if (move) setSession((s) => panPicture(s, move[0]!, move[1]!));
    else if (e.key === '+' || e.key === '=') zoomTo(zoom + ZOOM_STEP);
    else if (e.key === '-' || e.key === '_') zoomTo(zoom - ZOOM_STEP);
    else return;
    e.preventDefault();
  };

  return (
    <div data-picture-crop={kind} className="flex flex-col gap-3">
      <p id={hint} className="text-[13px] leading-snug text-slate-600 dark:text-slate-300">
        {SHAPE_WORDS[kind]}
        <span className="sr-only"> The arrow keys move it, and plus and minus zoom.</span>
      </p>
      <div
        ref={stage}
        role="group"
        aria-label={`Crop ${picture.name}`}
        aria-roledescription="crop area"
        aria-describedby={hint}
        tabIndex={0}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onKeyDown={onKeyDown}
        style={{ aspectRatio: PICTURE_NEEDS[kind].aspect }}
        className={`relative mx-auto w-full cursor-grab touch-none overflow-hidden rounded-xl bg-slate-100 ring-1 ring-slate-900/10 select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 active:cursor-grabbing dark:bg-slate-800 dark:ring-white/12 ${kind === 'favicon' ? 'max-w-60' : ''}`}
      >
        <img
          src={picture.url}
          alt=""
          draggable={false}
          className="pointer-events-none absolute max-w-none"
          style={{
            left: share(at.x - frame.x, frame.width),
            top: share(at.y - frame.y, frame.height),
            width: share(at.width, frame.width),
            height: share(at.height, frame.height),
          }}
        />
      </div>
      <label className="flex items-center gap-3 text-[13px] font-medium text-slate-700 dark:text-slate-200">
        Zoom
        <input
          type="range"
          min={1}
          max={most}
          step={0.01}
          value={zoom}
          // Nothing to zoom into: the picture is only just large enough.
          disabled={busy || most <= 1}
          aria-valuetext={`${Math.round(zoom * 100)}%`}
          onChange={(e) => zoomTo(Number(e.currentTarget.value))}
          className="h-6 min-w-0 flex-1 cursor-pointer accent-brand-600 disabled:cursor-not-allowed disabled:opacity-50 dark:accent-brand-400"
        />
      </label>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" busy={busy} onClick={() => onUse(croppedPart(session, picture))}>
          {busy ? 'Saving' : 'Use This Crop'}
        </Button>
        <Button size="sm" variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </div>
  );
}
