'use client';

// The image viewer's stage (liveworkspace/docs/specs/006-media/image-viewer.md "What it shows"): the dark ground and one
// picture, fitted to the room left by the top bar, drawn at the view's zoom and pan. While its address loads, a spinner;
// once it has loaded, it fades in; one that can't be shown says so in its place. The ground fades as a finger pulls a
// fitted picture down to close it.
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from 'react';
import { lucideImage } from '@liveworkspace/icons/lucide';
import { lucideGlyph } from '../icons/lucide-glyph';
import { Spinner } from '../Spinner';
import { useViewerGestures } from './use-viewer-gestures';
import { useViewerSource, warnMissing } from './use-viewer-source';
import type { ViewerImage } from './types';
import type { ZoomView } from './use-zoom-view';
import { fitSize, type Size } from './zoom';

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

// The image viewer's own room: under its top bar, between its arrows.
const ROOM = 'inset-x-4 bottom-4 top-14 sm:inset-x-16';

export function ViewerStage({
  image,
  zoomed: { view, setView, natural, setNatural },
  room,
  roomSize,
  onMove,
  onClose,
  roomClassName = ROOM,
  loadingFace,
  onMissing,
}: {
  image: ViewerImage;
  zoomed: ZoomView;
  room: RefObject<HTMLDivElement | null>;
  roomSize: Size;
  onMove: (dir: 1 | -1) => void;
  onClose: () => void;
  /** Where the room stands in the stage, for a host with bars of its own. */
  roomClassName?: string;
  /** Drawn while the picture loads, in place of the spinner. */
  loadingFace?: ReactNode;
  /** The host's own word on a picture that can't be shown: told once it can't, it draws it, and this draws nothing. */
  onMissing?: () => void;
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
  // Told once for each picture that can't be shown, whatever the host hands in on a later render.
  const tell = useRef(onMissing);
  useLayoutEffect(() => {
    tell.current = onMissing;
  });
  useEffect(() => {
    if (missing) tell.current?.();
  }, [missing, image.key]);

  return (
    <>
      <div
        aria-hidden
        data-viewer-ground=""
        // A press on the ground beside the picture's room (the arrows' margins) closes, as one in the room beside the
        // picture does.
        onClick={onClose}
        className="absolute inset-0 bg-slate-950 transition-opacity duration-200 motion-reduce:transition-none"
        style={
          pull ? { opacity: Math.max(0.2, 1 - pull / PULL_FADE_PX), transition: 'none' } : undefined
        }
      />
      <div
        ref={room}
        data-viewer-room=""
        {...handlers}
        className={`absolute ${roomClassName} flex touch-none select-none items-center justify-center ${
          zoomed ? 'cursor-grab active:cursor-grabbing' : ''
        }`}
      >
        {source.state === 'shown' && !missing ? (
          <img
            key={source.url}
            src={source.url}
            alt={image.alt ?? image.name}
            draggable={false}
            onLoad={(e) => {
              const el = e.currentTarget;
              setNatural({ width: el.naturalWidth, height: el.naturalHeight });
              setDrawn({ key: image.key, state: 'ready' });
            }}
            onError={() => {
              if (source.again()) return;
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
        {loading && loadingFace !== undefined ? loadingFace : null}
        {loading && loadingFace === undefined ? (
          <span
            role="status"
            aria-label="Loading image"
            data-viewer-loading=""
            className="absolute inset-0 m-auto flex size-10 animate-fade-in items-center justify-center text-white/80"
          >
            <Spinner size={28} />
          </span>
        ) : null}
        {missing && !onMissing ? (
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
