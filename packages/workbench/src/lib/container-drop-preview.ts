'use client';

import { useSyncExternalStore } from 'react';
import { containersByArea, holderAmong } from '@liveworkspace/element-model/containment';
import type { Element } from '@liveworkspace/element-model/element';
import { acceptsInlineIcon } from '@liveworkspace/element-model/element-colours';
import { isIconGlyph } from '@liveworkspace/element-model/icon-mode';
import { isTechIconId } from './tech-icons';
import { createListeners } from './listeners';

// The container an in-flight drag is DROPPING INTO (each canvas editor's docs/specs/008-canvas/drag-preview.md
// "Dropping into a container": livediagram, livedesign and livedocuments), for the overlay that lights its outline
// (components/canvas/ContainerHoldOverlay): a frame, a lane, a boundary, a stack or a container shape, all by the one
// containment rule (`holderAmong`), from a canvas drag or a palette drag alike. This channel never touches the
// document, so a hover cannot reach the undo stack, autosave or a peer's screen. The drag that publishes it clears it.
// The inline-icon fold reads the shared `acceptsInlineIcon`: a product's own-face kinds are never containers, so its
// own wrapper would answer the same for every holder.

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

type Box = { x: number; y: number; width: number; height: number };
type Boxed = Element & Box;

// What a drag can drop into, worked out once per drag: the containers that are not moving, smallest first, and every
// element's place in the order (the tie rule reads it). Keyed on the drag's start elements and the moving set, so a
// board without a container costs one scan a drag and nothing a frame. Null when no container stands still.
type DropField = { byArea: Boxed[]; index: Map<string, number> } | null;
const fieldCache = new WeakMap<
  readonly Element[],
  { moving: ReadonlyMap<string, unknown>; field: DropField }
>();
const NOTHING_MOVES: ReadonlyMap<string, unknown> = new Map();

function dropFieldOf(
  elements: readonly Element[],
  moving: ReadonlyMap<string, unknown>,
): DropField {
  const known = fieldCache.get(elements);
  if (known && known.moving === moving) return known.field;
  const byArea = containersByArea(elements).filter((c) => !moving.has(c.id));
  let field: DropField = null;
  if (byArea.length > 0) {
    const index = new Map<string, number>();
    elements.forEach((el, i) => {
      if (!index.has(el.id)) index.set(el.id, i);
    });
    field = { byArea, index };
  }
  fieldCache.set(elements, { moving, field });
  return field;
}

type Incoming = { type: Element['type']; id: string; shape?: string; iconId?: string };

// The one path every drag asks (drag-preview.md "Dropping into a container"): the container
// `incoming` would join with its box at `box`, or null when it would land on open ground, or would not land as itself
// (an icon released on a shape that takes an inline icon folds into it, canvas-and-palette.md "inline icons").
function dropTargetIn(field: DropField, incoming: Incoming, box: Box, at: number): string | null {
  if (!field) return null;
  const holder = holderAmong(field.byArea, { ...incoming, ...box } as Boxed, at, field.index);
  if (!holder) return null;
  const folds =
    isIconGlyph(incoming) && !isTechIconId(incoming.iconId) && acceptsInlineIcon(holder);
  return folds ? null : holder.id;
}

// A mind node with a parent is held by that parent, never by a box it is dropped in (containment.ts
// `deriveContainers`).
function heldByMindParent(el: Element, elements: readonly Element[]): boolean {
  if (el.type !== 'shape' || el.shape !== 'mind-node' || !el.mindParentId) return false;
  const parent = el.mindParentId;
  return elements.some((p) => p.id === parent && p.type === 'shape' && p.shape === 'mind-node');
}

/**
 * The container the dragged element would join where it now is, by the containment rule (its centre inside, the
 * smallest container of strictly greater area, a stack also of equal area, the tie rule on a tie), or null when
 * nothing would hold it. `tx`, `ty`: the drag's translation from its start. Runs once a drag frame: O(containers).
 */
export function containerDropTargetOf(
  elements: readonly Element[],
  startBounds: ReadonlyMap<string, Box>,
  primaryId: string,
  tx: number,
  ty: number,
): string | null {
  const start = startBounds.get(primaryId);
  if (!start) return null;
  const field = dropFieldOf(elements, startBounds);
  if (!field) return null;
  const at = field.index.get(primaryId);
  const el = at === undefined ? undefined : elements[at];
  if (!el || heldByMindParent(el, elements)) return null;
  const box = { x: start.x + tx, y: start.y + ty, width: start.width, height: start.height };
  return dropTargetIn(field, el, box, at!);
}

/**
 * The container a palette drag would drop its new element into: the footprint centred on the (snapped) canvas point,
 * landing after every element on the board, as the drop adds it. Same rule and same cost as a canvas drag.
 */
export function paletteDropTargetOf(
  elements: readonly Element[],
  footprint: { kind: string; x: number; y: number; width: number; height: number },
): string | null {
  const field = dropFieldOf(elements, NOTHING_MOVES);
  const { kind, x, y, width, height } = footprint;
  const box = { x: x - width / 2, y: y - height / 2, width, height };
  return dropTargetIn(field, { type: 'shape', id: '', shape: kind }, box, elements.length);
}
