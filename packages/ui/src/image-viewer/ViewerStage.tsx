'use client';

// The image viewer's stage (liveworkspace/docs/specs/006-media/image-viewer.md "What it shows"): the dark ground and one
// picture, fitted to the room left by the top bar, drawn at the view's zoom and pan. While its address loads, a spinner;
// once it has loaded, it fades in; one that can't be shown says so in its place. The ground fades as a finger pulls a
// fitted picture down to close it.
import { useEffect, useState, type RefObject } from 'react';
import { lucideImage } from '@liveworkspace/icons/lucide';
import { lucideGlyph } from '../icons/lucide-glyph';
import { Spinner } from '../Spinner';
import { useViewerGestures } from './use-viewer-gestures';
import { useViewerSource, warnMissing } from './use-viewer-source';
import type { ViewerImage } from './types';
import { fitSize, type Size, type View } from './zoom';

const BrokenIcon = /* @__PURE__ */ lucideGlyph(lucideImage, 24);

// How far down a pull fades the ground out entirely.
const PULL_FADE_PX = 400;

/** The room's size, kept as it changes (a rotated phone, a resized window). */
export function useRoomSize(room: RefObject<HTMLElement | null>): Size {
  const [size, setSize] = useState<Size>({ width: 0, height: 0 });
  useEffect(() => {
    const el = room.current;
    if (!el) return;
    const read = () => setSize({ width: el.clientWidth, height: el.clientHeight });
    read();
    if (typeof ResizeObserver !== 'function') return;
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, [room]);
  return size;
}

export function ViewerStage({
  image,
  view,
  setView,
  natural,
  onNatural,
  room,
  roomSize,
  onMove,
  onClose,
}: {
  image: ViewerImage;
  view: View;
  setView: (next: View) => void;
  natural: Size | null;
  onNatural: (size: Size) => void;
  room: RefObject<HTMLDivElement | null>;
  roomSize: Size;
  onMove: (dir: 1 | -1) => void;
  onClose: () => void;
}) {
  const source = useViewerSource(image);
  // Whether the <img> has loaded (ready: fade in) or failed to.
  const [drawn, setDrawn] = useState<{ key: string; state: 'ready' | 'failed' } | null>(null);
  const state = drawn?.key === image.key ? drawn.state : null;
  const box = natural ? fitSize(natural, roomSize) : { width: 0, height: 0 };
  const { pull, following, handlers } = useViewerGestures({
    room,
    box,
    roomSize,
    view,
    setView,
    onMove,
    onClose,
  });
  const missing = source.state === 'missing' || state === 'failed';
  const loading = !missing && state !== 'ready';
  const zoomed = view.scale > 1;

  return (
    <>
      <div
        aria-hidden
        data-viewer-ground=""
        // A press on the ground beside the picture's room (the arrows' margins) closes, as one in the room beside the
        // picture does.
        onClick={onClose}
        className="absolute inset-0 bg-slate-950/[0.96] transition-opacity duration-200 motion-reduce:transition-none"
        style={
          pull ? { opacity: Math.max(0.2, 1 - pull / PULL_FADE_PX), transition: 'none' } : undefined
        }
      />
      <div
        ref={room}
        data-viewer-room=""
        {...handlers}
        className={`absolute inset-x-4 bottom-4 top-14 flex touch-none select-none items-center justify-center sm:inset-x-16 ${
          zoomed ? 'cursor-grab active:cursor-grabbing' : ''
        }`}
      >
        {source.state === 'shown' && !missing ? (
          <img
            key={image.key}
            src={source.url}
            alt={image.alt ?? image.name}
            draggable={false}
            onLoad={(e) => {
              const el = e.currentTarget;
              onNatural({ width: el.naturalWidth, height: el.naturalHeight });
              setDrawn({ key: image.key, state: 'ready' });
            }}
            onError={() => {
              warnMissing(image.key);
              setDrawn({ key: image.key, state: 'failed' });
            }}
            data-viewer-image=""
            className={`max-h-full max-w-full transition-[opacity,transform] duration-200 ease-out will-change-transform motion-reduce:transition-none ${
              state === 'ready' ? 'opacity-100' : 'opacity-0'
            }`}
            style={{
              ...(natural && box.width > 0 ? { width: box.width, height: box.height } : null),
              transform: `translate(${view.x}px, ${view.y + pull}px) scale(${view.scale})`,
              // Under a finger, the mouse or the wheel it follows at once; otherwise it eases (a zoom button, a key, a
              // double-press, a pull let go springing back).
              transition: following || pull ? 'none' : undefined,
            }}
          />
        ) : null}
        {loading ? (
          <span
            role="status"
            aria-label="Loading image"
            data-viewer-loading=""
            className="absolute inset-0 m-auto flex size-10 animate-fade-in items-center justify-center text-white/80"
          >
            <Spinner size={28} />
          </span>
        ) : null}
        {missing ? (
          <span
            role="img"
            aria-label={`${image.name}: this image can't be shown`}
            data-viewer-missing=""
            className="flex flex-col items-center gap-2 text-white/70"
          >
            <BrokenIcon aria-hidden />
            <span aria-hidden className="text-[13px]">
              This image can&rsquo;t be shown
            </span>
          </span>
        ) : null}
      </div>
    </>
  );
}
