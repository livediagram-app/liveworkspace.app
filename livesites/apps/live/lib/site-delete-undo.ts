// Deleting the site open in the editor (docs/specs/013-workspace/trash.md "Deleting"): the shared handoff
// (@liveworkspace/workbench/lib/open-item-delete-undo), bound to this editor's key, design tombstones
// (lib/site-tombstones.ts) and telemetry.
import {
  openItemDeleteUndo,
  type TrashedItem,
} from '@liveworkspace/workbench/lib/open-item-delete-undo';
import { markSiteDeleted, unmarkSiteDeleted } from '@/lib/site-tombstones';
import { track } from '@/lib/telemetry';

export type TrashedSite = TrashedItem;

const deleteUndo = openItemDeleteUndo({
  key: 'livesites:deleted-site',
  markDeleted: markSiteDeleted,
  unmarkDeleted: unmarkSiteDeleted,
  onDeleted: () => track('Document', 'Deleted'),
});

export const trashOpenSite = deleteUndo.trashOpen;
export const handOffDeleteUndo = deleteUndo.handOff;
export const takeDeleteUndo = deleteUndo.take;
export const arrivedTrashed = deleteUndo.arrived;
