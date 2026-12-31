'use client';

// Move's second step for a file that is private notes about someone (a livepeople person), when it goes into a team
// (livepeople/docs/specs/013-workspace/sharing.md "Before it is shared"): what the team will be able to read, said
// before it moves. It fills the Move dialog's body and foot, as a folder's review does (FolderMoveReview.tsx).

import { BackBar, Button } from '@liveworkspace/ui';
import { Callout } from '@liveworkspace/ui/callout';
import { isolated } from '../quoted';
import { teamWillSee } from './shows-a-team';
import { DialogFooter } from '../ui/Dialog';

export function PrivateMoveReview({
  name,
  team,
  records,
  onBack,
  onCancel,
  onMove,
}: {
  name: string;
  team: string;
  records: number | null;
  onBack: () => void;
  onCancel: () => void;
  onMove: () => void;
}) {
  return (
    <>
      <div className="flex-1 overflow-y-auto px-5 py-4">
        <BackBar label="Choose a Place" onClick={onBack} />
        <Callout tone="warning" size="md" className="mt-3">
          {teamWillSee(name, team, records)}
        </Callout>
        <p className="mt-3 text-sm text-slate-700 dark:text-slate-200">
          {`If ${isolated(name)} is in this team, that includes them. Nothing tells them it moved.`}
        </p>
      </div>
      <DialogFooter>
        <Button variant="secondary" size="sm" onClick={onCancel}>
          Cancel
        </Button>
        <Button size="sm" onClick={onMove}>
          Move to the Team
        </Button>
      </DialogFooter>
    </>
  );
}
