// Align and Distribute for a document's canvas (liveworkspace/docs/specs/011-workbench/align-and-distribute.md): the
// shared write (@liveworkspace/workbench/hooks/canvas/useAlignSelection) bound to livedocuments: what holds still here
// (locked elements, layers and pages, a stack's members), the page one element aligns to, and the arrow rebind after a
// move when that preference is on.
import type { RefObject } from 'react';
import {
  rebindArrowAnchorsAfterMove,
  type Element,
  type LaidOutPage,
  type Tab,
} from '@livedocuments/document';
import type { Selection } from '@liveworkspace/workbench/lib/selection-store';
import {
  useAlignSelection as useSharedAlignSelection,
  type AlignSelection,
} from '@liveworkspace/workbench/hooks/canvas/useAlignSelection';
import { alignHeldIds, alignPageTarget } from '@/lib/align-selection';
import { track } from '@/lib/telemetry';

type AlignDeps = {
  isReadOnly: boolean;
  readSelection: () => Selection;
  activeTab: Tab;
  // The laid-out pages: what holds (a locked page) and what one element aligns to.
  pages: readonly LaidOutPage[];
  // The editor's element commit: one history step over the live elements, refused when edits are blocked.
  commit: (map: (els: Element[]) => Element[]) => void;
  autoRebindArrowsRef: RefObject<boolean>;
};

export type { AlignSelection };

export function useAlignSelection(deps: AlignDeps): AlignSelection {
  const { activeTab, pages } = deps;
  return useSharedAlignSelection<Element>({
    isReadOnly: deps.isReadOnly,
    readSelection: deps.readSelection,
    elements: activeTab.elements,
    commit: deps.commit,
    heldIds: (els) => alignHeldIds(els, activeTab.layers, pages),
    pageTarget: (el) => alignPageTarget(el, pages),
    afterMove: (els, movedIds) =>
      deps.autoRebindArrowsRef.current ? rebindArrowAnchorsAfterMove(els, movedIds) : els,
    track: (type) => track('Element', 'Changed', type),
  });
}
