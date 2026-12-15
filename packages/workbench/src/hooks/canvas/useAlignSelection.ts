// Align and Distribute for the selection (liveworkspace/docs/specs/011-workbench/align-and-distribute.md): the one
// write every entry point runs in every editor (the selection bar's Align menu, the selection menu, the command
// palette and the keys). One commit through the editor's element commit, so the action is one undo step and reaches
// collaborators as any edit does. Each editor binds what holds still, the box one element aligns to (an editor with
// pages) and what follows a move (its arrow rebind).
import type { Element, ElementId } from '@liveworkspace/element-model/element';
import {
  alignChoices,
  alignedElements,
  alignSelectedIds,
  alignTelemetryType,
  type AlignAction,
  type AlignRect,
} from '../../lib/align-actions';
import type { Selection } from '../../lib/selection-store';

/** The board after an action on `ids`, and the ids it moved (none, and the board itself, when nothing moves). */
export type AlignArrange<E extends { id: ElementId }> = (
  elements: E[],
  ids: ReadonlySet<ElementId>,
  action: AlignAction,
  held: ReadonlySet<ElementId>,
  target: AlignRect | null,
) => { elements: E[]; movedIds: Set<ElementId> };

export type AlignSelectionDeps<E extends { id: ElementId }> = {
  isReadOnly: boolean;
  readSelection: () => Selection;
  // The active tab's elements as they are now (to find one selected element's page).
  elements: readonly E[];
  // The editor's element commit: one history step over the live elements, refused when edits are blocked.
  commit: (map: (els: E[]) => E[]) => void;
  // What never moves: locked elements, locked layers (and pages), what a stack lays out.
  heldIds: (els: E[]) => ReadonlySet<ElementId>;
  // The box one selected element aligns to (its page), or null. Editors without pages leave it out.
  pageTarget?: (el: E) => AlignRect | null;
  // What follows the moved ids (pinned arrows rebound as after a drag, when the editor's preference is on).
  afterMove?: (els: E[], movedIds: Set<ElementId>) => E[];
  // The editor's Element · Changed telemetry, with the action's type.
  track: (type: string) => void;
  // How many of the selected ids move on their own (an editor whose selection can hold pieces that ride with
  // another, livehuddle's Doors and a Room's contents). Left out, every selected id counts.
  memberCount?: (els: readonly E[], ids: ReadonlySet<ElementId>) => number;
};

export type AlignSelection = {
  // Runs an action on the selection as it is now. False when it was not offered (nothing to align).
  run: (action: AlignAction) => boolean;
};

/**
 * The one write over any editor's elements, given how its board moves (`arrange`). An editor whose elements are not
 * element-model's (livehuddle, whose Rooms carry their Doors and keep inside their floor) binds this with its own.
 */
export function useAlignSelectionOf<E extends { id: ElementId }>(
  deps: AlignSelectionDeps<E> & { arrange: AlignArrange<E> },
): AlignSelection {
  const run = (action: AlignAction): boolean => {
    if (deps.isReadOnly) return false;
    const ids = alignSelectedIds(deps.readSelection());
    const single = ids.size === 1 ? deps.elements.find((e) => ids.has(e.id)) : undefined;
    const target = single && deps.pageTarget ? deps.pageTarget(single) : null;
    const count = deps.memberCount ? deps.memberCount(deps.elements, ids) : ids.size;
    const choices = alignChoices(count, target !== null);
    if (action.kind === 'align' ? !choices.align : !choices.distribute) return false;
    deps.commit((els) => {
      const out = deps.arrange(els, ids, action, deps.heldIds(els), target);
      if (out.movedIds.size === 0) return els;
      return deps.afterMove ? deps.afterMove(out.elements, out.movedIds) : out.elements;
    });
    deps.track(alignTelemetryType(action));
    return true;
  };
  return { run };
}

/** The one write over element-model's elements: the shared geometry (`alignedElements`). */
export function useAlignSelection<E extends Element>(deps: AlignSelectionDeps<E>): AlignSelection {
  return useAlignSelectionOf<E>({ ...deps, arrange: alignedElements });
}
