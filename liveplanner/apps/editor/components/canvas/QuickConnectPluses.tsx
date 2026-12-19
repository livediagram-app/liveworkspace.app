import { useMemo, type PointerEvent as ReactPointerEvent } from 'react';
import {
  placeQuickPluses,
  quickPlusObstacles,
} from '@liveworkspace/workbench/lib/quick-plus-placement';
import type { Element, Rect } from '@liveplanner/project';
import type { QuickConnectDirection, QuickConnectKind } from '@/lib/canvas';
import { QuickConnectRing } from '@/components/canvas/QuickConnectRing';

// The four quick-connect "+" buttons around a single selected element (docs/specs/008-canvas/canvas-and-palette.md),
// one per side, each opening its ring. Drawn in the canvas grips layer, above every element.
export function QuickConnectPluses({
  selectedElement,
  bounds,
  elements,
  zoom,
  quickRingOpen,
  setQuickRingOpen,
  openOnHover,
  onSpawnConnect,
  onStartArrow,
  onAddTableRow,
  onAddTableColumn,
}: {
  selectedElement: Element | undefined;
  bounds: Rect;
  // The board around the selection: each plus keeps clear of its neighbours on it.
  elements: readonly Element[];
  zoom: number;
  // Which ring is open (lifted to Canvas so only one opens at a time). null = all closed.
  quickRingOpen: QuickConnectDirection | null;
  setQuickRingOpen: (placement: QuickConnectDirection | null) => void;
  openOnHover: boolean;
  onSpawnConnect: (direction: QuickConnectDirection, kind: QuickConnectKind) => void;
  onStartArrow: (direction: QuickConnectDirection, e: ReactPointerEvent) => void;
  onAddTableRow: () => void;
  onAddTableColumn: () => void;
}) {
  const selectedIsTable = selectedElement?.type === 'table';
  const sides = [
    { placement: 'right', x: bounds.x + bounds.width, y: bounds.y + bounds.height / 2 },
    { placement: 'below', x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height },
    { placement: 'left', x: bounds.x, y: bounds.y + bounds.height / 2 },
    { placement: 'above', x: bounds.x + bounds.width / 2, y: bounds.y },
  ] as const;
  // Each plus keeps clear of the neighbours around the selection (docs/specs/008-canvas/canvas-and-palette.md
  // "Quick add + connect"): a plus over the next node down covered its label. The board scan runs when the
  // selection, the board or the zoom changes, never per frame; placing four pluses against what it finds is cheap.
  const selectedId = selectedElement?.id;
  const obstacles = useMemo(
    () => quickPlusObstacles(elements, selectedId, bounds, zoom),
    [elements, selectedId, bounds, zoom],
  );
  const spots = placeQuickPluses(sides, bounds, obstacles, zoom);
  return (
    <>
      {spots.map(({ placement, x, y, reach }) => (
        <QuickConnectRing
          key={placement}
          x={x}
          y={y}
          placement={placement}
          reach={reach}
          zoom={zoom}
          open={quickRingOpen === placement}
          openOnHover={openOnHover}
          onToggle={() => setQuickRingOpen(quickRingOpen === placement ? null : placement)}
          onOpen={() => setQuickRingOpen(placement)}
          onClose={() => setQuickRingOpen(null)}
          onSpawn={(kind) => onSpawnConnect(placement, kind)}
          onArrowPointerDown={(e) => onStartArrow(placement, e)}
          // Table ring (docs/specs/008-canvas/canvas-and-palette.md): Arrow + this side's structural add.
          variant={selectedIsTable ? 'table' : 'default'}
          onAddTableRow={selectedIsTable && placement === 'below' ? onAddTableRow : undefined}
          onAddTableColumn={selectedIsTable && placement === 'right' ? onAddTableColumn : undefined}
        />
      ))}
    </>
  );
}
