// A file on its way from the Explorer to a canvas (liveworkspace/docs/specs/004-index/linked-files.md "Placing one"). What a
// drag carries can be read as it starts and as it is dropped, never between, so it is read as it starts and kept: the
// outline is then the size the file will land at.
import { useEffect, useState, useSyncExternalStore, type RefObject } from 'react';
import { hasFileDrag, readFileDrag } from '@liveworkspace/files/drag';
import { linkedFileOf, type LinkedFile } from '@liveworkspace/element-model/linked-file';
import { createListeners } from '../../lib/listeners';
import { overFloatingPanel } from '../../lib/canvas-pointer';

let dragged: LinkedFile | null = null;
const listeners = createListeners();
const set = (next: LinkedFile | null) => {
  if (next === dragged) return;
  dragged = next;
  listeners.notify();
};

// Heard at the window, after the Explorer's own handler has written what the drag carries.
const onStart = (e: DragEvent) => {
  const file = readFileDrag(e.dataTransfer);
  set(file ? linkedFileOf(file) : null);
  // Looked up while it is carried, so the rest of what it says of itself is known by the time it lands.
  if (file) void import('./linked-file-reads').then((m) => m.linkedFileReads.read(file.id));
};
const onEnd = () => set(null);

let watchers = 0;
function watchDrags(): () => void {
  if (watchers++ === 0) {
    window.addEventListener('dragstart', onStart);
    window.addEventListener('dragend', onEnd);
    window.addEventListener('drop', onEnd);
  }
  return () => {
    if (--watchers > 0) return;
    window.removeEventListener('dragstart', onStart);
    window.removeEventListener('dragend', onEnd);
    window.removeEventListener('drop', onEnd);
    set(null);
  };
}

/** The Explorer's file being dragged over this page, or null. */
export function useDraggedFile(): LinkedFile | null {
  useEffect(watchDrags, []);
  return useSyncExternalStore(
    listeners.subscribe,
    () => dragged,
    () => null,
  );
}

type Point = { x: number; y: number };

/** Where the pointer is while `file` is dragged, on the screen and on the canvas; null off the canvas, or over a panel on
 *  it. */
export function useDragPoint(
  file: LinkedFile | null,
  wrapperRef: RefObject<HTMLElement | null>,
  zoom: number,
): { screen: Point; canvas: Point } | null {
  const [point, setPoint] = useState<{ screen: Point; canvas: Point } | null>(null);
  if (!file && point) setPoint(null);
  useEffect(() => {
    if (!file) return;
    const onOver = (e: DragEvent) => {
      const target = e.target as Element | null;
      const rect = wrapperRef.current?.getBoundingClientRect();
      const over = !!rect && !!target?.closest?.('main') && !overFloatingPanel(target);
      setPoint(
        over
          ? {
              screen: { x: e.clientX, y: e.clientY },
              canvas: { x: (e.clientX - rect.left) / zoom, y: (e.clientY - rect.top) / zoom },
            }
          : null,
      );
    };
    document.addEventListener('dragover', onOver);
    return () => document.removeEventListener('dragover', onOver);
  }, [file, wrapperRef, zoom]);
  return point;
}

/** Whether a drag over the canvas is a file of the Explorer's: all that can be known before the drop. */
export const overWithFile = (e: { dataTransfer: DataTransfer }): boolean =>
  hasFileDrag(e.dataTransfer);

/** The file a drop carried, as an element keeps it; null when it carried none. */
export function droppedFile(e: { dataTransfer: DataTransfer }): LinkedFile | null {
  const file = readFileDrag(e.dataTransfer);
  return file && linkedFileOf(file);
}
