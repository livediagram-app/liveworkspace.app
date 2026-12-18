'use client';

import { useSyncExternalStore } from 'react';
import { createListeners } from '@liveworkspace/workbench/lib/listeners';
import {
  boxHoldsPoint,
  hasGeometry,
  holdsAsContainer,
  isContainer,
  type Element,
} from '@livediagram/document';

// The container shape an in-flight drag is DROPPING INTO (docs/specs/009-elements/container-shapes.md "How it looks"),
// for the overlay that lights its outline. Same discipline as `lane-preview.ts`: this channel never touches the
// document, so a hover cannot reach the undo stack, autosave or a peer's screen. The drag that publishes it clears it.

let target: string | null = null;
const listeners = createListeners();

export function setContainerDropTarget(next: string | null): void {
  if (next === target) return;
  target = next;
  listeners.notify();
}

export function useContainerDropTarget(): string | null {
  return useSyncExternalStore(
    listeners.subscribe,
    () => target,
    () => null,
  );
}

type Boxed = Element & { x: number; y: number; width: number; height: number };
type StartBox = { x: number; y: number; width: number; height: number };

// The containers a drag could drop into, smallest first: every container that is not moving with it. Worked out once
// per drag (keyed on the drag's start elements), so a board without a container shape costs one scan a drag and
// nothing a frame. Null when no container shape stands still, as nothing can light.
const candidatesCache = new WeakMap<readonly Element[], Boxed[] | null>();

function candidatesOf(
  elements: readonly Element[],
  moving: ReadonlyMap<string, StartBox>,
): Boxed[] | null {
  const known = candidatesCache.get(elements);
  if (known !== undefined) return known;
  const list = elements
    .filter((el): el is Boxed => !moving.has(el.id) && hasGeometry(el) && isContainer(el))
    .sort((a, b) => a.width * a.height - b.width * b.height);
  const found = list.some(holdsAsContainer) ? list : null;
  candidatesCache.set(elements, found);
  return found;
}

/**
 * The container shape the dragged element would join where it now is, by the containment rule (its centre inside,
 * the smallest container of strictly greater area, the earlier on a tie), or null when that holder is a Frame, Lane,
 * Boundary or Stack, or nothing. `tx`, `ty`: the drag's translation from its start.
 */
export function containerDropTargetOf(
  elements: readonly Element[],
  startBounds: ReadonlyMap<string, StartBox>,
  primaryId: string,
  tx: number,
  ty: number,
): string | null {
  const start = startBounds.get(primaryId);
  if (!start) return null;
  const candidates = candidatesOf(elements, startBounds);
  if (!candidates) return null;
  const area = start.width * start.height;
  const centre = { x: start.x + tx + start.width / 2, y: start.y + ty + start.height / 2 };
  const holder = candidates.find((c) => c.width * c.height > area && boxHoldsPoint(c, centre));
  return holder && holdsAsContainer(holder) ? holder.id : null;
}
