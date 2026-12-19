import { useMemo, type PointerEvent as ReactPointerEvent } from 'react';
import {
  placeQuickPluses,
  quickPlusObstacles,
} from '@liveworkspace/workbench/lib/quick-plus-placement';
import {
  canAppendWebRow,
  isEntity,
  isConceptShape,
  isFlowchartStep,
  type Element,
  type Rect,
} from '@livediagram/document';
import type { QuickConnectDirection, QuickConnectKind } from '@/lib/canvas';
import { QuickConnectRing } from '@/components/canvas/QuickConnectRing';
import { useMindGrow } from '@/components/canvas/MindGrowContext';
import { WEB_ROW_ACTION } from '@/lib/web-row-actions';
import { takesNextStep } from '@/lib/next-step';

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
  onStartPencil,
  onAddTableRow,
  onAddTableColumn,
  onAppendWebRow,
  onAddEntityField,
  onAddRelatedEntity,
  onAddNextStep,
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
  onStartPencil: () => void;
  onAddTableRow: () => void;
  onAddTableColumn: () => void;
  onAppendWebRow?: (elementId: string) => void;
  // Entities (docs/specs/009-elements/entity.md "Growing a model"): Add Field and Add Related Entity.
  onAddEntityField?: () => void;
  onAddRelatedEntity?: (side: QuickConnectDirection) => void;
  // Next Step (docs/specs/008-canvas/canvas-and-palette.md "Next Step"): absent in read-only.
  onAddNextStep?: (elementId: string, side: QuickConnectDirection) => void;
}) {
  const growMind = useMindGrow();
  const selectedIsTable = selectedElement?.type === 'table';
  const selectedIsMind = selectedElement?.type === 'shape' && selectedElement.shape === 'mind-node';
  const selectedIsStep = !!selectedElement && isFlowchartStep(selectedElement);
  const selectedIsEntity = isEntity(selectedElement) && !selectedElement.locked;
  // Web components (docs/specs/009-elements/web-components-and-no-groups.md): the ring's "Add stat / step / link", while
  // there is room for one more.
  const webRow =
    selectedElement?.type === 'shape' && onAppendWebRow && canAppendWebRow(selectedElement)
      ? {
          ...WEB_ROW_ACTION[selectedElement.shape]!,
          onAdd: () => onAppendWebRow(selectedElement.id),
        }
      : undefined;
  // A shape or sticky note that takes a Next Step leads its ring with it.
  const nextStepFrom = takesNextStep(selectedElement) && onAddNextStep ? selectedElement.id : null;
  // A concept graphic grows by its rows only: one "+" beneath it, offering just its add.
  const rowOnly = selectedElement?.type === 'shape' && isConceptShape(selectedElement.shape);
  const allSides = [
    { placement: 'right', x: bounds.x + bounds.width, y: bounds.y + bounds.height / 2 },
    { placement: 'below', x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height },
    { placement: 'left', x: bounds.x, y: bounds.y + bounds.height / 2 },
    { placement: 'above', x: bounds.x + bounds.width / 2, y: bounds.y },
  ] as const;
  // Full (no room for another row): nothing to offer, so no "+" at all.
  const sides = rowOnly
    ? webRow
      ? allSides.filter((s) => s.placement === 'below')
      : []
    : allSides;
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
          onPencil={onStartPencil}
          webRow={webRow}
          rowOnly={rowOnly}
          // Table ring (docs/specs/008-canvas/canvas-and-palette.md): Arrow + this side's structural add.
          variant={selectedIsTable ? 'table' : 'default'}
          onAddTableRow={selectedIsTable && placement === 'below' ? onAddTableRow : undefined}
          onAddTableColumn={selectedIsTable && placement === 'right' ? onAddTableColumn : undefined}
          // Mind map (docs/specs/009-elements/mind-node.md): Add child / Add sibling, each naming its
          // shortcut in the hover card. Only on a mind node, and only where there is a grower (not
          // the share view, embed, or exports).
          // A flowchart step grows the same way (docs/specs/009-elements/flowchart.md): Add Step / Add Branch.
          onGrowMind={
            (selectedIsMind || selectedIsStep) && growMind
              ? (relation) => growMind.grow(selectedElement.id, relation)
              : undefined
          }
          growing={selectedIsStep ? 'flowchart' : 'mind'}
          // An entity's ring (docs/specs/009-elements/entity.md): Add Related Entity on every side, Add
          // Field on the bottom one.
          entity={
            selectedIsEntity && onAddRelatedEntity
              ? {
                  onAddRelated: () => onAddRelatedEntity(placement),
                  onAddField: placement === 'below' ? onAddEntityField : undefined,
                }
              : undefined
          }
          onNextStep={
            nextStepFrom !== null ? () => onAddNextStep?.(nextStepFrom, placement) : undefined
          }
        />
      ))}
    </>
  );
}
