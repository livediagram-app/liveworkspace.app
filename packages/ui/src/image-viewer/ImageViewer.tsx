'use client';

// The full-screen image viewer every app shares (liveworkspace/docs/specs/006-media/image-viewer.md). A modal drawn over
// whatever is open, a card's panel included: its panel is the last in the page, so the dialog under it ignores its
// Escape and leaves focus to it (Dialog's isTopDialog, useFocusTrap's topModal), and a press inside it never reaches
// the panel behind (its events stop here). Closing hands focus back to what opened it and leaves the rest as it was.
// Loaded on its own (index.ts's LazyImageViewer), so no page pays for it until a picture is pressed.
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type SyntheticEvent,
} from 'react';
import { lucideChevronLeft, lucideChevronRight } from '@liveworkspace/icons/lucide';
import { DialogDismissContext } from '../dialog/dialog-dismiss';
import { DialogInlineContext, DialogPhoneSheetContext } from '../dialog/dialog-slot';
import { lucideGlyph } from '../icons/lucide-glyph';
import { Portal } from '../Portal';
import { Tooltip } from '../Tooltip';
import { useBackCloses } from '../useBackCloses';
import { useEscape } from '../useEscape';
import { useFocusTrap } from '../useFocusTrap';
import { useMediaQuery } from '../useMediaQuery';
import { ViewerStage, useRoomSize } from './ViewerStage';
import { ViewerTopBar } from './ViewerTopBar';
import { preloadViewerImage } from './use-viewer-source';
import type { ImageViewerProps } from './types';
import { FIT, clampPan, fitSize, stepScale, zoomAbout, type Size, type View } from './zoom';

const PrevIcon = /* @__PURE__ */ lucideGlyph(lucideChevronLeft, 22);
const NextIcon = /* @__PURE__ */ lucideGlyph(lucideChevronRight, 22);

const ARROW =
  'absolute top-1/2 z-10 flex size-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-slate-900/60 text-white ring-1 ring-white/15 backdrop-blur-sm transition-colors hover:bg-slate-800/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70 motion-reduce:transition-none';

const MODAL = '[aria-modal="true"]';

// Whether `node` is the modal drawn on top: the last open one in the page.
function isTop(node: HTMLElement | null): boolean {
  if (!node) return false;
  const all = node.ownerDocument.querySelectorAll(MODAL);
  return all[all.length - 1] === node;
}

// A press typed into a field (none in the viewer today, but a host's toast may hold one) keeps its keys.
const typing = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || target.tagName === 'INPUT' || target.tagName === 'TEXTAREA');

// What stays inside the viewer: its presses and keys never reach the panel that rendered it.
const stop = (e: SyntheticEvent) => e.stopPropagation();

const clampIndex = (i: number, n: number) => Math.max(0, Math.min(n - 1, Math.round(i) || 0));

export function ImageViewer({ images, start, onClose, onIndexChange, help }: ImageViewerProps) {
  const count = images.length;
  const [index, setIndex] = useState(() => clampIndex(start, count));
  const at = clampIndex(index, count);
  const image = images[at];
  const [view, setView] = useState<View>(FIT);
  const [natural, setNatural] = useState<{ key: string; size: Size } | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const room = useRef<HTMLDivElement>(null);
  const roomSize = useRoomSize(room);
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
  const naturalSize = natural && image && natural.key === image.key ? natural.size : null;
  const box = naturalSize ? fitSize(naturalSize, roomSize) : { width: 0, height: 0 };

  const go = (next: number) => {
    const i = clampIndex(next, count);
    if (i === at) return;
    setIndex(i);
    setView(FIT);
    onIndexChange?.(i);
  };
  // The view as drawn: a window resized smaller holds a zoomed picture's pan inside the stage.
  const shown = view.scale > 1 ? clampPan(view, box, roomSize) : view;
  const zoom = (dir: 1 | -1) =>
    setView(zoomAbout(shown, stepScale(shown.scale, dir), { x: 0, y: 0 }, box, roomSize));

  // An empty list has nothing to show.
  useEffect(() => {
    if (count === 0) close();
  });

  useFocusTrap(rootRef, count > 0, 'container');
  useEscape(
    () => {
      if (isTop(rootRef.current)) close();
    },
    // Capture, and no further: a key pressed inside the viewer never bubbles up to the document (onKeyDown={stop}
    // below), and the card beneath must not take this Escape as its own.
    { enabled: count > 0, preventDefault: true, capture: true, stopPropagation: true },
  );
  useBackCloses(count > 0 && coarse, close);

  // The keys, while this is the top layer.
  const keys = useRef<(e: KeyboardEvent) => void>(() => {});
  useLayoutEffect(() => {
    keys.current = (e) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || typing(e.target)) return;
      if (!isTop(rootRef.current)) return;
      const act: Record<string, () => void> = {
        ArrowLeft: () => go(at - 1),
        ArrowRight: () => go(at + 1),
        Home: () => go(0),
        End: () => go(count - 1),
        '+': () => zoom(1),
        '=': () => zoom(1),
        '-': () => zoom(-1),
        '0': () => setView(FIT),
      };
      const run = act[e.key];
      if (!run) return;
      e.preventDefault();
      run();
    };
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => keys.current(e);
    // In the capture phase: the viewer's own `onKeyDown={stop}` keeps a key pressed inside it from reaching the card
    // beneath, and (React listening at the root) that would also keep it from a bubbling listener on the document.
    document.addEventListener('keydown', onKey, true);
    return () => document.removeEventListener('keydown', onKey, true);
  }, []);

  // The neighbours load ahead once the picture shown is there, once per picture shown.
  const list = useRef(images);
  useLayoutEffect(() => {
    list.current = images;
  });
  const ready = naturalSize !== null;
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
    <Portal>
      <ResetDialogContexts>
        <div
          ref={rootRef}
          role="dialog"
          aria-modal="true"
          aria-label={image.name}
          data-dialog-panel=""
          data-image-viewer=""
          tabIndex={-1}
          onPointerDown={stop}
          onClick={stop}
          onKeyDown={stop}
          onContextMenu={stop}
          onDragStart={stop}
          onWheel={stop}
          className="fixed inset-0 z-[var(--z-modal)] animate-fade-in overflow-hidden text-white outline-none motion-reduce:animate-none"
        >
          <ViewerStage
            image={image}
            view={shown}
            setView={setView}
            natural={naturalSize}
            onNatural={(size) => setNatural({ key: image.key, size })}
            room={room}
            roomSize={roomSize}
            onMove={(dir) => go(at + dir)}
            onClose={close}
          />
          <ViewerTopBar
            name={image.name}
            index={at}
            count={count}
            scale={shown.scale}
            onZoom={zoom}
            onFit={() => setView(FIT)}
            onDownload={act(image.download)}
            onOpenInNewTab={act(image.openInNewTab)}
            help={help}
            onClose={close}
          />
          {count > 1 ? (
            <>
              {at > 0 ? (
                <Tooltip label="Previous Image">
                  <button
                    type="button"
                    aria-label="Previous Image"
                    onClick={() => go(at - 1)}
                    className={`${ARROW} left-3 sm:left-4`}
                  >
                    <PrevIcon aria-hidden />
                  </button>
                </Tooltip>
              ) : null}
              {at < count - 1 ? (
                <Tooltip label="Next Image">
                  <button
                    type="button"
                    aria-label="Next Image"
                    onClick={() => go(at + 1)}
                    className={`${ARROW} right-3 sm:right-4`}
                  >
                    <NextIcon aria-hidden />
                  </button>
                </Tooltip>
              ) : null}
            </>
          ) : null}
          <p aria-live="polite" className="sr-only">
            {place}
          </p>
        </div>
      </ResetDialogContexts>
    </Portal>
  );
}

// A dialog above the viewer in the React tree (a card's panel) hands down how its own controls close it: the viewer's
// Close closes the viewer alone, at once, and is never drawn inline in Tools.
function ResetDialogContexts({ children }: { children: ReactNode }) {
  return (
    <DialogDismissContext value={null}>
      <DialogInlineContext value={false}>
        <DialogPhoneSheetContext value={false}>{children}</DialogPhoneSheetContext>
      </DialogInlineContext>
    </DialogDismissContext>
  );
}
