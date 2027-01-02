'use client';

// The full-screen image viewer every app shares (liveworkspace/docs/specs/006-media/image-viewer.md): a modal
// (ViewerModal) over whatever is open, holding one picture at a time (ViewerStage), its top bar and its arrows.
// Loaded on its own (index.ts's LazyImageViewer), so no page pays for it until a picture is pressed.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useMediaQuery } from '../useMediaQuery';
import { ViewerArrow } from './ViewerArrow';
import { ViewerModal, useViewerKeys } from './ViewerModal';
import { ViewerStage, useRoomSize } from './ViewerStage';
import { ViewerTopBar } from './ViewerTopBar';
import { preloadViewerImage } from './use-viewer-source';
import { useZoomView } from './use-zoom-view';
import type { ImageViewerProps } from './types';

const clampIndex = (i: number, n: number) => Math.max(0, Math.min(n - 1, Math.round(i) || 0));

export function ImageViewer({ images, start, onClose, onIndexChange, help }: ImageViewerProps) {
  const count = images.length;
  const [index, setIndex] = useState(() => clampIndex(start, count));
  const at = clampIndex(index, count);
  const image = images[at];
  const rootRef = useRef<HTMLDivElement>(null);
  const room = useRef<HTMLDivElement>(null);
  const roomSize = useRoomSize(room);
  const zoomed = useZoomView(image?.key, roomSize);
  const coarse = useMediaQuery('(pointer: coarse)');
  // Closing runs once, by whichever way comes first.
  const closed = useRef(false);
  const onCloseRef = useRef(onClose);
  useLayoutEffect(() => {
    onCloseRef.current = onClose;
  });
  const close = () => {
    if (closed.current) return;
    closed.current = true;
    onCloseRef.current();
  };

  const go = (next: number) => {
    const i = clampIndex(next, count);
    if (i === at) return;
    setIndex(i);
    zoomed.fit();
    onIndexChange?.(i);
  };

  // An empty list has nothing to show.
  useEffect(() => {
    if (count === 0) close();
  });

  useViewerKeys(rootRef, (e) => {
    const act: Record<string, () => void> = {
      ArrowLeft: () => go(at - 1),
      ArrowRight: () => go(at + 1),
      Home: () => go(0),
      End: () => go(count - 1),
      '+': () => zoomed.zoom(1),
      '=': () => zoomed.zoom(1),
      '-': () => zoomed.zoom(-1),
      '0': zoomed.fit,
    };
    const run = act[e.key];
    run?.();
    return run !== undefined;
  });

  // The neighbours load ahead once the picture shown is there, once per picture shown.
  const list = useRef(images);
  useLayoutEffect(() => {
    list.current = images;
  });
  const ready = zoomed.natural !== null;
  useEffect(() => {
    if (!ready) return;
    preloadViewerImage(list.current[at - 1]);
    preloadViewerImage(list.current[at + 1]);
  }, [ready, at]);

  if (!image) return null;
  const place = count > 1 ? `${image.name}, ${at + 1} of ${count}` : image.name;
  const act = (run: (() => void | Promise<unknown>) | undefined) =>
    run ? () => void Promise.resolve(run()).catch(() => undefined) : undefined;

  return (
    <ViewerModal
      root={rootRef}
      name={image.name}
      backCloses={coarse}
      onEscape={close}
      onBack={close}
      data-image-viewer=""
    >
      <ViewerStage
        image={image}
        zoomed={zoomed}
        room={room}
        roomSize={roomSize}
        onMove={(dir) => go(at + dir)}
        onClose={close}
      />
      <ViewerTopBar
        name={image.name}
        index={at}
        count={count}
        scale={zoomed.view.scale}
        onZoom={zoomed.zoom}
        onFit={zoomed.fit}
        onDownload={act(image.download)}
        onOpenInNewTab={act(image.openInNewTab)}
        help={help}
        onClose={close}
      />
      {at > 0 ? (
        <ViewerArrow dir="previous" label="Previous Image" onClick={() => go(at - 1)} />
      ) : null}
      {at < count - 1 ? (
        <ViewerArrow dir="next" label="Next Image" onClick={() => go(at + 1)} />
      ) : null}
      <p aria-live="polite" className="sr-only">
        {place}
      </p>
    </ViewerModal>
  );
}
