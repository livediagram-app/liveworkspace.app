// Align and Distribute for a knowledgebase page's canvas (liveworkspace/docs/specs/011-workbench/align-and-distribute.md):
// the shared write (@liveworkspace/workbench/hooks/canvas/useAlignSelection) bound to this editor: what holds still
// here (locked elements and layers, a stack's members) and the arrow rebind after a move when that preference is on.
import type { RefObject } from 'react';
import {
  rebindArrowAnchorsAfterMove,
  stackedElementIds,
  type Element,
  type ElementId,
  type Tab,
} from '@liveknowledge/document';
import type { Selection } from '@liveworkspace/workbench/lib/selection-store';
import {
  useAlignSelection as useSharedAlignSelection,
  type AlignSelection,
} from '@liveworkspace/workbench/hooks/canvas/useAlignSelection';
import { lockedElementIds } from '@liveworkspace/document-editor/lib/locked-element-ids';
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

/** What never moves: a locked element, everything on a locked layer, and what a stack lays out. */
export function alignHeldIds(elements: Element[], layers: Tab['layers']): Set<ElementId> {
  const held = lockedElementIds(elements, layers);
  for (const id of stackedElementIds(elements)) held.add(id);
  return held;
}

export function useAlignSelection(deps: AlignDeps): AlignSelection {
  const { activeTab } = deps;
  return useSharedAlignSelection<Element>({
    isReadOnly: deps.isReadOnly,
    readSelection: deps.readSelection,
    elements: activeTab.elements,
    commit: (map) => deps.commit(map),
    heldIds: (els) => alignHeldIds(els, activeTab.layers),
    afterMove: (els, movedIds) =>
      deps.autoRebindArrowsRef.current ? rebindArrowAnchorsAfterMove(els, movedIds) : els,
    track: (type) => track('Element', 'Changed', type),
  });
}
