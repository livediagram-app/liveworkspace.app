import { useMemo } from 'react';
import type { Element, Tab } from '@livediagram/document';
import { useLatest } from '@liveworkspace/workbench/hooks/ui/useLatest';
import { getTheme } from '@/lib/themes';
import type { QuickConnectDirection } from '@/lib/canvas';
import { flowDirection, planNextStep, takesNextStep } from '@/lib/next-step';
import { offShutLayers } from '@/lib/shut-layers';
import { track } from '@/lib/telemetry';

// Next Step (docs/specs/008-canvas/canvas-and-palette.md "Next Step"): the ring's first option, Tab and Cmd/Ctrl+Arrow.
// The copy and its arrow land in ONE commit, so one undo takes both back and collaborators receive one change; the
// copy is selected with its label editor open.
export type NextStepActions = {
  // Whether the element takes a next step here (and the session may add one).
  can: (id: string) => boolean;
  // Adds one from `id` on `side`, or along the flow when no side is given (Tab).
  add: (id: string, side?: QuickConnectDirection) => void;
};

export function useNextStep({
  activeTab,
  commit,
  styleNewElement,
  setSelectedId,
  setEditingId,
  setEditCursorAtEnd,
  editsBlocked,
}: {
  activeTab: Tab;
  commit: (mapElements: (els: Element[]) => Element[]) => void;
  styleNewElement: <T extends Element>(el: T) => T;
  setSelectedId: (id: string | null) => void;
  setEditingId: (id: string | null) => void;
  setEditCursorAtEnd: (atEnd: boolean) => void;
  editsBlocked: boolean;
}): NextStepActions {
  const sourceOf = (id: string) => {
    if (editsBlocked) return null;
    const el = activeTab.elements.find((e) => e.id === id);
    return takesNextStep(el) ? el : null;
  };

  const add = (id: string, side?: QuickConnectDirection) => {
    const source = sourceOf(id);
    if (!source) return;
    const elements = activeTab.elements;
    const direction = side ?? flowDirection(elements, source);
    const { step, arrow } = planNextStep(elements, source, direction, {
      step: crypto.randomUUID(),
      arrow: crypto.randomUUID(),
    });
    // Dressed like any arrow drawn from a shape: the tab theme's stroke, then the remembered arrow style
    // (useBoxedDragHandlers.beginAnchorDrag), its pinned ends kept.
    const stroke = getTheme(activeTab.theme).elementStroke ?? undefined;
    const dressed = styleNewElement({ ...arrow, ...(stroke ? { strokeColor: stroke } : {}) });
    const placed = offShutLayers([step], activeTab.layers, 'with-copies');
    commit((els) => [...els, ...placed, { ...dressed, from: arrow.from, to: arrow.to }]);
    setSelectedId(step.id);
    // An empty label: the caret simply sits in it.
    setEditCursorAtEnd(true);
    setEditingId(step.id);
    track('Element', 'Added', 'NextStep');
  };

  // One object for the editor's life, read through to the latest state: the label editor's context and the canvas
  // props carry it, and a fresh one each render would re-render every label editor's consumer for nothing.
  const latest = useLatest({ sourceOf, add });
  return useMemo(
    () => ({
      can: (id: string) => latest.current.sourceOf(id) !== null,
      add: (id: string, side?: QuickConnectDirection) => latest.current.add(id, side),
    }),
    [latest],
  );
}
