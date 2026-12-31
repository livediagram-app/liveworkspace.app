'use client';

// Move Folder (liveworkspace/docs/specs/004-index/one-explorer.md "Move Folder"): Change Folder's dialog for a folder.
// Within its space it moves at once; to another, the dialog turns to what the move does (FolderMoveReview) and moves
// from there. A drop on another space opens it on that step (`to`).

import type { Folder } from '@liveworkspace/index-client';
import { isWithin } from '../data/useFolders';
import type { CreateTeam, FindTeam } from '../teams/RefreshTeamsButton';
import type { Destination, PickerFolder, PickerTeam } from '../dialogs/PlacementBrowser';
import { FolderMoveReview, type MovePlaceName } from '../dialogs/FolderMoveReview';
import { isolated, quoted } from '../quoted';
import { SIDEBAR_LABELS } from '../views';
import { useExplorer } from './context';
import { MoveToFolderDialog } from './lazy-dialogs';

export function MoveFolderDialog({
  folder,
  to,
  personal,
  teams: allTeams,
  onCreateFolder,
  onCreateTeam,
  onFindTeam,
  onClose,
}: {
  folder: Folder;
  to?: Destination;
  personal: PickerFolder[];
  teams: PickerTeam[];
  onCreateFolder: (
    name: string,
    parentId: string | null,
    teamId: string | null,
  ) => Promise<PickerFolder | null>;
  onCreateTeam?: CreateTeam;
  onFindTeam?: FindTeam;
  onClose: () => void;
}) {
  const { folders, teams, teamName, client, toast } = useExplorer();
  // Never into itself or below itself.
  const outside = (list: PickerFolder[]) =>
    list.filter((f) => !isWithin(folders.byId, f.id, folder.id));
  const spaceName = (teamId: string | null) =>
    teamId ? (teamName(teamId) ?? 'the team') : SIDEBAR_LABELS.myWork;
  const nameOf = (dest: Destination): MovePlaceName => ({
    teamId: dest.teamId,
    space: spaceName(dest.teamId),
    folder: dest.folderId ? (folders.byId.get(dest.folderId)?.name ?? 'the folder') : null,
  });
  const from: Destination = { teamId: folder.teamId, folderId: folder.parentId };
  const said = (dest: Destination) => {
    const place = nameOf(dest);
    return `Moved ${quoted(folder.name)} to ${isolated(place.folder ?? place.space)}.`;
  };

  const within = (dest: Destination) =>
    void folders.move(folder.id, dest.folderId).then((ok) => {
      if (!ok) return;
      // Said with an Undo that moves it back, as an item's Change Folder is: the sidebar folds a folder moved into a
      // closed one out of sight, so the move would otherwise go unseen.
      toast.show(said(dest), {
        tone: 'success',
        action: { label: 'Undo', run: () => void folders.move(folder.id, from.folderId) },
      });
    });

  const across = async (dest: Destination, version: string) => {
    const names = { from: spaceName(from.teamId), to: spaceName(dest.teamId) };
    const result = await folders.moveToSpace(
      folder.id,
      { teamId: dest.teamId, parentId: dest.folderId },
      names,
      { expect: version },
    );
    if (!result.ok) return result;
    const moveId = result.moved?.id;
    toast.show(said(dest), {
      tone: 'success',
      // None when the answer was lost and the move only found to have happened: its id went with the answer.
      action: moveId
        ? {
            label: 'Undo',
            run: () =>
              void folders
                .moveToSpace(
                  folder.id,
                  { teamId: from.teamId, parentId: from.folderId },
                  { from: names.to, to: names.from },
                  { undo: moveId },
                )
                .then((back) => {
                  if (!back.ok)
                    toast.error(
                      back.reread
                        ? `Couldn’t undo: something in ${quoted(folder.name)} has changed since it moved. Use Move Folder to move it back.`
                        : back.words,
                    );
                }),
          }
        : undefined,
    });
    return result;
  };

  return (
    <MoveToFolderDialog
      subjectName={folder.name}
      subjectKind="folder"
      personalFolders={outside(personal)}
      teams={
        // The folder's own space is always offered, even before the person's teams are read.
        folder.teamId && !teams.some((t) => t.id === folder.teamId)
          ? [
              ...allTeams,
              {
                id: folder.teamId,
                name: spaceName(folder.teamId),
                folders: outside(folders.folders.filter((f) => f.teamId === folder.teamId)),
              },
            ]
          : allTeams.map((t) => ({ ...t, folders: outside(t.folders) }))
      }
      currentTeamId={folder.teamId}
      currentFolderId={folder.parentId}
      onCreateFolder={onCreateFolder}
      onCreateTeam={onCreateTeam}
      onFindTeam={onFindTeam}
      onPick={within}
      onClose={onClose}
      reviews={(dest) => dest.teamId !== folder.teamId}
      reviewFirst={to}
      review={({ dest, back, setBusy }) => (
        <FolderMoveReview
          from={nameOf(from)}
          to={nameOf(dest)}
          plan={(signal) =>
            client.planFolderMove(folder.id, dest.teamId, { signal }).then((r) => r.plan)
          }
          move={(plan) => across(dest, plan.version)}
          onBack={back}
          onCancel={onClose}
          onMoved={onClose}
          onBusy={setBusy}
        />
      )}
    />
  );
}
