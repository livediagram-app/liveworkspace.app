'use client';

// liveplanner's MoveToFolderDialog: "Move “<name>”", the placement browser, Cancel and Move Here. It takes
// plain folders and teams, so a host can use it without the rest of the Explorer.

import { useId, useState, type ReactNode } from 'react';
import { Button, Tooltip } from '@liveworkspace/ui';
import { HeroDialogHeader } from '@liveworkspace/ui/dialog-hero';
import { moveToFolderHeroArt } from '@liveworkspace/ui/dialog-hero-art/move-to-folder';
import { Dialog, DialogFooter } from '../ui/Dialog';
import type { CreateTeam, FindTeam } from '../teams/RefreshTeamsButton';
import {
  PlacementBrowser,
  parsePlacement,
  placementValue,
  type Destination,
  type PlacementSpace,
  type PickerFolder,
  type PickerTeam,
} from './PlacementBrowser';
import { ExplorerHelp } from '../help-articles';

export type MoveToFolderDialogProps = {
  subjectName: string;
  subjectKind: 'item' | 'folder';
  // My Work's folders; omitted when My Work is not a destination.
  personalFolders?: PickerFolder[];
  // Teams the subject may move into, each with its folders.
  teams?: PickerTeam[];
  currentTeamId?: string | null;
  currentFolderId?: string | null;
  onCreateFolder?: (
    name: string,
    parentId: string | null,
    teamId: string | null,
  ) => Promise<PickerFolder | null>;
  // New Team among the spaces, and Refresh after its unconfirmed answer (PlacementBrowser's).
  onCreateTeam?: CreateTeam;
  onFindTeam?: FindTeam;
  onPick: (dest: Destination) => void;
  onClose: () => void;
  // Spaces of their own (Archived, Offline), chosen by `onPickSpace`; `currentSpace` when it is in one now.
  spaces?: readonly PlacementSpace[];
  currentSpace?: string | null;
  onPickSpace?: (value: string) => void;
  // The line under the title, where the default ("Pick a destination folder or team.") would mislead.
  subtitle?: string;
  // A place whose move is checked first (a folder's, to another space): Continue instead of Move Here, then `review`
  // in place of the browser. `reviewFirst` opens on it (a drop, which has chosen the place already).
  reviews?: (dest: Destination) => boolean;
  review?: (step: {
    dest: Destination;
    back: () => void;
    // While the move runs, the dialog can't be closed.
    setBusy: (busy: boolean) => void;
  }) => ReactNode;
  reviewFirst?: Destination;
};

const stay = () => {};

export function MoveToFolderDialog({
  subjectName,
  subjectKind,
  personalFolders,
  teams,
  currentTeamId = null,
  currentFolderId = null,
  onCreateFolder,
  onCreateTeam,
  onFindTeam,
  onPick,
  onClose,
  spaces,
  currentSpace = null,
  onPickSpace,
  subtitle,
  reviews,
  review,
  reviewFirst,
}: MoveToFolderDialogProps) {
  const current = currentSpace ?? placementValue(currentTeamId, currentFolderId);
  const [placement, setPlacement] = useState(
    reviewFirst ? placementValue(reviewFirst.teamId, reviewFirst.folderId) : current,
  );
  const [reviewing, setReviewing] = useState(reviewFirst !== undefined);
  const [busy, setBusy] = useState(false);
  const toReview = (value: string) =>
    !spaces?.some((s) => s.value === value) && reviews?.(parsePlacement(value)) === true;
  const commit = (value: string) => {
    if (value === current) return;
    if (toReview(value)) {
      setPlacement(value);
      setReviewing(true);
      return;
    }
    if (spaces?.some((s) => s.value === value)) onPickSpace?.(value);
    else onPick(parsePlacement(value));
    onClose();
  };
  const teamList = teams ?? [];
  const titleId = useId();
  return (
    <Dialog
      onClose={busy ? stay : onClose}
      ariaLabel="Move to folder"
      size="lg"
      className="max-h-[80vh]"
    >
      <HeroDialogHeader
        art={moveToFolderHeroArt}
        titleId={titleId}
        title={
          <Tooltip label={`Move “${subjectName}”`}>
            <span>{`Move “${subjectName}”`}</span>
          </Tooltip>
        }
        subtitle={
          reviewing
            ? 'Check who can open it, then move it.'
            : (subtitle ??
              (teamList.length > 0 || onCreateTeam
                ? 'Pick a destination folder or team.'
                : subjectKind === 'folder'
                  ? 'Pick the folder it should live inside.'
                  : 'Pick a destination folder.'))
        }
        help={<ExplorerHelp article="folders" />}
        onClose={busy ? stay : onClose}
      />
      {reviewing && review ? (
        review({
          dest: parsePlacement(placement),
          back: () => setReviewing(false),
          setBusy,
        })
      ) : (
        <>
          <div className="flex-1 overflow-y-auto px-5 py-4">
            <PlacementBrowser
              placement={placement}
              onPlacement={setPlacement}
              onCommitPlacement={commit}
              folders={personalFolders ?? []}
              showPersonal={personalFolders !== undefined}
              teams={teamList}
              onCreateFolder={onCreateFolder}
              onCreateTeam={onCreateTeam}
              onFindTeam={onFindTeam}
              spaces={spaces}
            />
          </div>
          <DialogFooter>
            <Button variant="secondary" size="sm" onClick={onClose}>
              Cancel
            </Button>
            <Button size="sm" disabled={placement === current} onClick={() => commit(placement)}>
              {toReview(placement) ? 'Continue' : 'Move Here'}
            </Button>
          </DialogFooter>
        </>
      )}
    </Dialog>
  );
}
