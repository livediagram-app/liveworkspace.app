// Floating chrome that must show past a page's edge (liveworkspace/docs/specs/011-workbench/label-editor.md "The
// toolbar"). In Pages mode a page clip cuts the element views off at the page edges, and the label editor's toolbar
// renders inside its element's view: by a page's edge (a text near an infographic page's side, a wide slide title on a
// phone) it was cut off with the element. The toolbar publishes its box here, in the clip layer's own px, and each
// product's page clip adds those boxes to its clip path, so the toolbar always shows whole.
import { useSyncExternalStore } from 'react';

/** A box in the page clip layer's own coordinates (the canvas world's px). */
export type ClipExemption = { x: number; y: number; width: number; height: number };

const exemptions = new Map<string, ClipExemption>();
const listeners = new Set<() => void>();
let snapshot: readonly ClipExemption[] = [];

function changed() {
  snapshot = [...exemptions.values()];
  for (const l of listeners) l();
}

/** Shows `box` past the page clip (null: no longer), under `id`. Unchanged within a px: nothing is told. */
export function setClipExemption(id: string, box: ClipExemption | null): void {
  const was = exemptions.get(id);
  if (!box) {
    if (!was) return;
    exemptions.delete(id);
    changed();
    return;
  }
  if (
    was &&
    Math.abs(was.x - box.x) <= 1 &&
    Math.abs(was.y - box.y) <= 1 &&
    Math.abs(was.width - box.width) <= 1 &&
    Math.abs(was.height - box.height) <= 1
  )
    return;
  exemptions.set(id, box);
  changed();
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};
const read = () => snapshot;
const none: readonly ClipExemption[] = [];

/** The boxes a page clip shows whatever the pages: added to its clip path by the product's PageClip. */
export function useClipExemptions(): readonly ClipExemption[] {
  return useSyncExternalStore(subscribe, read, () => none);
}

/** The exemptions as clip-path subpaths (`M x y H … V … H … Z`), to append to the pages' own. */
export function clipExemptionPath(boxes: readonly ClipExemption[]): string {
  return boxes.map((b) => `M${b.x} ${b.y}H${b.x + b.width}V${b.y + b.height}H${b.x}Z`).join('');
}

/** A screen box in a clip layer's own px: its offset from the layer's corner over the layer's on-screen scale. */
export function toClipLayerBox(
  layer: HTMLElement,
  box: { left: number; top: number; right: number; bottom: number },
  pad = 0,
): ClipExemption | null {
  const r = layer.getBoundingClientRect();
  if (layer.offsetWidth === 0 || r.width === 0) return null;
  const scale = r.width / layer.offsetWidth;
  const x = (box.left - r.left) / scale - pad;
  const y = (box.top - r.top) / scale - pad;
  return {
    x: Math.round(x),
    y: Math.round(y),
    width: Math.round((box.right - box.left) / scale + 2 * pad),
    height: Math.round((box.bottom - box.top) / scale + 2 * pad),
  };
}

/** For tests: forget every exemption. */
export function resetClipExemptionsForTests(): void {
  exemptions.clear();
  changed();
}
