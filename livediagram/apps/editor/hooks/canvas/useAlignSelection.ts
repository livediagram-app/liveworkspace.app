// Align and Distribute for a diagram (liveworkspace/docs/specs/011-workbench/align-and-distribute.md): the shared
// write (@liveworkspace/workbench/hooks/canvas/useAlignSelection) bound to this editor: what holds still here (locked
// elements and locked layers), the arrow rebind after a move when that preference is on, and the telemetry. A
// diagram has no pages to align one element to.
import type { RefObject } from 'react';
import { rebindArrowAnchorsAfterMove, type Element, type Tab } from '@livediagram/document';
import type { Selection } from '@liveworkspace/workbench/lib/selection-store';
import {
  useAlignSelection as useSharedAlignSelection,
  type AlignSelection,
} from '@liveworkspace/workbench/hooks/canvas/useAlignSelection';
import { lockedElementIds } from '@/lib/locked-element-ids';
import { track } from '@/lib/telemetry';

type AlignDeps = {
  isReadOnly: boolean;
  readSelection: () => Selection;
  activeTab: Tab;
  // The editor's element commit: one history step over the live elements, refused when edits are blocked.
  commit: (map: (els: Element[]) => Element[]) => void;
  autoRebindArrowsRef: RefObject<boolean>;
};

export type { AlignSelection };

export function useAlignSelection(deps: AlignDeps): AlignSelection {
  const { activeTab } = deps;
  return useSharedAlignSelection<Element>({
    isReadOnly: deps.isReadOnly,
    readSelection: deps.readSelection,
    elements: activeTab.elements,
    commit: deps.commit,
    heldIds: (els) => lockedElementIds(els, activeTab.layers),
    afterMove: (els, movedIds) =>
      deps.autoRebindArrowsRef.current ? rebindArrowAnchorsAfterMove(els, movedIds) : els,
    track: (type) => track('Element', 'Changed', type),
  });
}
