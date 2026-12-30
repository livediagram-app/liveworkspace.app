// Where a workspace frame is, and its address (docs/specs/013-workspace/workbench-embeds.md "What renders", blueprint
// "The workspace frame", WB56), shared by every editor and bound to this one's /document pages.
import {
  createWorkspacePlaces,
  type WorkspacePlaceOf,
} from '@liveworkspace/workbench/lib/embed/workspace-place';

export type WorkspacePlace = WorkspacePlaceOf<'document'>;

export const workspacePlaces = createWorkspacePlaces('document');
export const { appHrefOfPlace, workspacePlaceOf } = workspacePlaces;
