// Deleting the plan open in the editor (docs/specs/013-workspace/trash.md "Deleting"): the shared handoff
// (@liveworkspace/workbench/lib/open-item-delete-undo), bound to this editor's key, tombstones (lib/project-tombstones.ts)
// and telemetry. The plan is tombstoned first, so neither the autosave debounce nor the unload flush can write it back
// while it goes to the Trash; then the editor leaves for the Explorer at the folder the plan was in, which offers the
// Undo on arrival. The handoff lives in sessionStorage for one page load and only for a moment.
import { openItemDeleteUndo } from '@liveworkspace/workbench/lib/open-item-delete-undo';
import { markProjectDeleted, unmarkProjectDeleted } from '@/lib/project-tombstones';
import { track } from '@/lib/telemetry';

const deleteUndo = openItemDeleteUndo({
  key: 'liveplanner:deleted-project',
  markDeleted: markProjectDeleted,
  unmarkDeleted: unmarkProjectDeleted,
  onDeleted: () => track('Project', 'Deleted'),
});

/** The open plan to the Trash, then to its folder in the Explorer with its Undo. Resolves false, with the plan
 *  writable again, when the index refuses; the caller says so. */
export const trashOpenPlan = deleteUndo.trashOpen;
export const handOffDeleteUndo = deleteUndo.handOff;
/** The handed-over delete, taken (read once and cleared); null when there is none or it is stale. */
export const takeDeleteUndo = deleteUndo.take;
/** The plan deleted just before this page opened, for the Explorer's Undo; null on the server or when none. */
export const arrivedTrashed = deleteUndo.arrived;
