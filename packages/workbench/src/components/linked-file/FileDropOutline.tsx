'use client';

// Where a file dragged from the Explorer will land (liveworkspace/docs/specs/004-index/linked-files.md "Placing one"): a
// dashed outline its size, centred on the pointer, under the picture the drag itself carries.
import type { RefObject } from 'react';
import type { LinkedFile } from '@liveworkspace/element-model/linked-file';
import { useDraggedFile, useDragPoint } from './linked-file-drag';

export function FileDropOutline({
  zoom,
  sizeAt,
  wrapperRef,
}: {
  zoom: number;
  // The size a file lands at, in canvas px, dropped at a canvas point. Absent where nothing can be placed.
  sizeAt:
    | ((file: LinkedFile, at: { x: number; y: number }) => { width: number; height: number })
    | undefined;
  // The canvas's moved and scaled layer, for the point under the pointer.
  wrapperRef: RefObject<HTMLElement | null>;
}) {
  const dragged = useDraggedFile();
  const file = sizeAt ? dragged : null;
  const over = useDragPoint(file, wrapperRef, zoom);
  if (!file || !sizeAt || !over) return null;
  const { width, height } = sizeAt(file, over.canvas);
  return (
    <div
      aria-hidden
      data-file-drop-outline=""
      className="pointer-events-none fixed z-[var(--z-overlay)] animate-fade-in rounded-md border-2 border-dashed border-brand-600 bg-brand-500/10 dark:border-brand-400 dark:bg-brand-400/15"
      style={{
        left: over.screen.x - (width * zoom) / 2,
        top: over.screen.y - (height * zoom) / 2,
        width: width * zoom,
        height: height * zoom,
      }}
    />
  );
}
