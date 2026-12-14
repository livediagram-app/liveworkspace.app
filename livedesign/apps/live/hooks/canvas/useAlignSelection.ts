// Align and Distribute for the selection (docs/specs/008-canvas/align-and-distribute.md): the one write every entry
// point runs (the selection bar's Align menu, the selection menu, the element menu, the command palette and the
// keys). One commit through the editor's element commit, so the action is one undo step and reaches collaborators as
// any edit does; arrows pinned to what moved are rebound as after a drag when that preference is on.
import type { RefObject } from 'react';
import {
  rebindArrowAnchorsAfterMove,
  type Element,
  type LaidOutPage,
  type Tab,
} from '@livedesign/design';
import type { Selection } from '@liveworkspace/workbench/lib/selection-store';
import {
  ALIGN_TELEMETRY,
  alignChoices,
  alignedElements,
  alignHeldIds,
  alignPageTarget,
  type AlignAction,
} from '@/lib/align-selection';
import { track } from '@/lib/telemetry';

type AlignDeps = {
  isReadOnly: boolean;
  readSelection: () => Selection;
  activeTab: Tab;
  pages: readonly LaidOutPage[];
  // The editor's element commit: one history step over the live elements, refused when edits are blocked.
  commit: (map: (els: Element[]) => Element[]) => void;
  autoRebindArrowsRef: RefObject<boolean>;
};

export type AlignSelection = {
  // Runs an action on the selection as it is now. False when it was not offered (nothing to align).
  run: (action: AlignAction) => boolean;
};

/** The selected ids as one set: the multi-selection, else the single selection. */
function selectedIds(s: Selection): Set<string> {
  if (s.multiSelectedIds.size > 0) return new Set(s.multiSelectedIds);
  return s.selectedId ? new Set([s.selectedId]) : new Set();
}

export function useAlignSelection(deps: AlignDeps): AlignSelection {
  const run = (action: AlignAction): boolean => {
    if (deps.isReadOnly) return false;
    const ids = selectedIds(deps.readSelection());
    const { activeTab, pages } = deps;
    const single = ids.size === 1 ? activeTab.elements.find((e) => ids.has(e.id)) : undefined;
    const target = single ? alignPageTarget(single, pages) : null;
    const choices = alignChoices(ids.size, target !== null);
    if (action.kind === 'align' ? !choices.align : !choices.distribute) return false;
    deps.commit((els) => {
      const held = alignHeldIds(els, activeTab.layers, pages);
      const out = alignedElements(els, ids, action, held, target);
      if (out.movedIds.size === 0) return els;
      return deps.autoRebindArrowsRef.current
        ? rebindArrowAnchorsAfterMove(out.elements, out.movedIds)
        : out.elements;
    });
    track(
      'Element',
      'Changed',
      ALIGN_TELEMETRY[action.kind === 'align' ? action.edge : action.axis],
    );
    return true;
  };
  return { run };
}
