import { ownSpaceName } from '@liveworkspace/ui/own-space';
import type { FolderStore } from '../data/useFolders';
import type { ThisBrowserFolder } from '../this-browser';
import { SIDEBAR_LABELS, VIEW_TITLES, type ExplorerView } from '../views';

/** The name a view goes by: its pane heading's title, and the phone's sections bar (one-explorer.md "The sidebar",
 *  On a phone). A folder's own name ("Folder" while the folders load), a team's name at its root and on its Assets
 *  and Trash tabs (My Work's or Offline's for theirs), a local folder's name kept Offline (its root's name for one not
 *  there). */
export function viewTitle(
  view: ExplorerView,
  folders: Pick<FolderStore, 'byId'>,
  teamName: (id: string | null) => string | null,
  localFolders: readonly ThisBrowserFolder[] = [],
  ownName: string = ownSpaceName(),
): string {
  switch (view.kind) {
    case 'offline':
      return (
        (view.folder ? localFolders.find((f) => f.id === view.folder)?.name : undefined) ??
        VIEW_TITLES.offline
      );
    case 'folder':
      return folders.byId.get(view.id)?.name ?? 'Folder';
    // The page's own header names it, once read.
    case 'organisation':
      return SIDEBAR_LABELS.organisation;
    case 'team':
      return view.folderId
        ? (folders.byId.get(view.folderId)?.name ?? 'Folder')
        : (teamName(view.id) ?? 'Team');
    // A space's Assets, Archive and Trash are tabs of its page, whose heading names the space (one-explorer.md "A space's
    // tabs").
    case 'gallery':
    case 'shape-libraries':
    case 'walkthroughs':
    case 'trash':
    case 'brand':
    case 'archived':
      if (view.kind === 'brand') return ownName;
      if (view.kind === 'archived' && view.team === undefined && !view.offline)
        return VIEW_TITLES.archived;
      if ((view.kind === 'trash' || view.kind === 'archived') && view.offline)
        return VIEW_TITLES.offline;
      return view.team ? (teamName(view.team) ?? 'Team') : ownName;
    // The reader's own space, on any of its tabs.
    case 'all':
    case 'dashboard':
    case 'usage':
    case 'people':
      return ownName;
    default:
      return VIEW_TITLES[view.kind];
  }
}
