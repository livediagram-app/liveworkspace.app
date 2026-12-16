// The place an editor's delete landed the page on (liveworkspace/docs/specs/022-interface-design/undo-not-confirm.md
// "Where the open item's delete lands", Work Tracker 1896): the folder the deleted item was in, by its address. A folder
// gone or out of reach by then gives way to its space's Files root, on that arrival only; any other folder link that
// can't be read still says "Folder not found".
import { createContext, useContext } from 'react';
import { explorerPath, teamFilesView, withLens, type ExplorerView } from '../views';

/** The address (without its lens) of the view the page opened on with a delete's Undo, or null. */
export const DeleteArrivalContext = createContext<string | null>(null);

/** The address a delete's arrival is keyed by: the view's place, without its lens. */
export const arrivalKeyOf = (view: ExplorerView): string => explorerPath(withLens(view, ''));

/** The space's Files root a missing folder gives way to: a team's, else My Work's. Null for a view that is no folder. */
export function folderFallbackOf(view: ExplorerView): ExplorerView | null {
  if (view.kind === 'folder') return { kind: 'all' };
  if (view.kind === 'team' && view.folderId) return teamFilesView(view.id);
  return null;
}

/** Whether `view` is the one an editor's delete just landed the page on. */
export function useArrivedFromDelete(view: ExplorerView): boolean {
  const arrival = useContext(DeleteArrivalContext);
  return arrival !== null && arrival === arrivalKeyOf(view);
}
