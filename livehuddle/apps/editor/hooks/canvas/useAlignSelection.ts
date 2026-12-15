// Align and Distribute for a Space (docs/specs/008-canvas/canvas-and-palette.md "Align and Distribute"): the shared
// write (@liveworkspace/workbench/hooks/canvas/useAlignSelection, liveworkspace/docs/specs/011-workbench/
// align-and-distribute.md) bound to this editor: its own arrangement (alignedSpace: Rooms carry their Doors, Windows
// and contents and keep inside their floor), what holds still here (the pieces another person holds; livehuddle has no
// element lock) and the telemetry. A Space has no pages to align one piece to.
import type { Element, Tab } from '@livehuddle/document';
import type { Selection } from '@liveworkspace/workbench/lib/selection-store';
import {
  useAlignSelectionOf,
  type AlignSelection,
} from '@liveworkspace/workbench/hooks/canvas/useAlignSelection';
import { alignedSpace, spaceAlignMemberCount } from '@/lib/space-align';
import { track } from '@/lib/telemetry';

type AlignDeps = {
  isReadOnly: boolean;
  readSelection: () => Selection;
  activeTab: Tab;
  // The editor's element commit: one history step over the live elements, refused when edits are blocked.
  commit: (map: (els: Element[]) => Element[]) => void;
  // Whether another person holds the piece ("Locked to <name>").
  lockedByOther: (id: string) => boolean;
};

export type { AlignSelection };

export function useAlignSelection(deps: AlignDeps): AlignSelection {
  return useAlignSelectionOf<Element>({
    isReadOnly: deps.isReadOnly,
    readSelection: deps.readSelection,
    elements: deps.activeTab.elements,
    commit: deps.commit,
    heldIds: (els) => new Set(els.filter((el) => deps.lockedByOther(el.id)).map((el) => el.id)),
    arrange: (els, ids, action, held) => alignedSpace(els, ids, action, held),
    // A Door, or what rides with a selected Room, is no member: Distribute wants three that move.
    memberCount: spaceAlignMemberCount,
    track: (type) => track('Element', 'Changed', type),
  });
}
