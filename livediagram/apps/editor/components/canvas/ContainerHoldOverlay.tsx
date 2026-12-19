'use client';

import { useEffect, useMemo } from 'react';
import {
  deriveContainers,
  hasGeometry,
  holdsAsContainer,
  type Element,
} from '@livediagram/document';
import { useSelectionOf } from '@liveworkspace/workbench/hooks/canvas/useSelectionStore';
import { useCanvasGesture } from '@liveworkspace/workbench/lib/canvas-gesture';
import { useCanvasZoom } from '@liveworkspace/workbench/components/canvas/CanvasZoomContext';
import { useCanvasSurface } from '@liveworkspace/workbench/components/canvas/CanvasSurfaceContext';
import { elementSelector } from '@liveworkspace/workbench/lib/canvas-selectors';
import { SELECTION_BOX_FALLBACK } from '@/lib/selection-box';
import { useContainerDropTarget } from '@/lib/container-drop-preview';

// How a container shape shows what it holds (docs/specs/009-elements/container-shapes.md "How it looks", design 1A
// Quiet Outline): nothing at rest; selected, a faint dashed ring round each element it holds; and while a drag drops
// into any container (a frame, lane, boundary or stack as well), its own outline lit in the selection blue with a soft
// halo. Drawn in the world layer, in canvas
// coordinates, never touching the document.

// The ring: this far outside the held element's box and this rounded, in screen px; the line's alpha in percent.
const RING_GAP_PX = 3;
const RING_RADIUS_PX = 6;
const RING_ALPHA_PCT = 45;

export function ContainerHoldOverlay({ elements }: { elements: readonly Element[] }) {
  const surface = useCanvasSurface();
  const blue = SELECTION_BOX_FALLBACK[surface];
  return (
    <>
      <HeldRings elements={elements} blue={blue} />
      <DropHalo blue={blue} />
    </>
  );
}

// The selected container shape's direct members, ringed. Only for one shape selected on its own, and hidden while
// anything moves, so a drag never draws them at pointer rate.
function HeldRings({ elements, blue }: { elements: readonly Element[]; blue: string }) {
  const selectedId = useSelectionOf((s) => (s.multiSelectedIds.size === 0 ? s.selectedId : null));
  const gesture = useCanvasGesture();
  const zoom = useCanvasZoom();
  const selected = selectedId ? elements.find((el) => el.id === selectedId) : undefined;
  // Worked out only at rest: a drag of the shape changes the elements every frame and shows no rings.
  const active = selected !== undefined && holdsAsContainer(selected) && gesture === 'idle';
  const held = useMemo(() => {
    if (!active || !selectedId) return [];
    const holders = deriveContainers(elements);
    return elements.filter(
      (el) => holders.get(el.id) === selectedId && el.type !== 'arrow' && hasGeometry(el),
    ) as (Element & { x: number; y: number; width: number; height: number })[];
  }, [elements, active, selectedId]);
  if (held.length === 0) return null;
  const gap = RING_GAP_PX / zoom;
  return (
    <div aria-hidden data-container-held-rings="" className="pointer-events-none absolute inset-0">
      {held.map((el) => (
        <div
          key={el.id}
          className="absolute"
          style={{
            left: el.x - gap,
            top: el.y - gap,
            width: el.width + gap * 2,
            height: el.height + gap * 2,
            border: `${1 / zoom}px dashed color-mix(in srgb, ${blue} ${RING_ALPHA_PCT}%, transparent)`,
            borderRadius: RING_RADIUS_PX / zoom,
          }}
        />
      ))}
    </div>
  );
}

// The container a drag is dropping into, of any kind: a frame, lane, boundary, stack or container shape
// (docs/specs/008-canvas/drag-preview.md "Dropping into a container"). Its element view carries `data-container-drop`, which
// globals.css turns into a blue outline and halo that follow its own silhouette (a drop-shadow follows its alpha). An
// attribute rather than a render, so lighting a container re-renders no element.
function DropHalo({ blue }: { blue: string }) {
  const target = useContainerDropTarget();
  useEffect(() => {
    if (!target) return;
    const node = document.querySelector<HTMLElement>(elementSelector(target));
    if (!node) return;
    node.setAttribute('data-container-drop', '');
    node.style.setProperty('--container-drop', blue);
    return () => {
      node.removeAttribute('data-container-drop');
      node.style.removeProperty('--container-drop');
    };
  }, [target, blue]);
  return null;
}
