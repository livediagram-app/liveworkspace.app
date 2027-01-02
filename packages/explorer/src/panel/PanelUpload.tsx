'use client';

// The editors' panel's Upload Files (one-explorer.md "Uploading"): beside New <Kind>, and as New's, what it adds lands where
// Home's does. The arrow alone, named on hover and to a screen reader, since the header's row holds four doors.

import { buttonClassName, Tooltip } from '@liveworkspace/ui';
import { useFiles } from '../files/context';
import { UploadIcon } from '../ui/icons';
import type { Placement } from '../types';

export const HOME_PLACE: Placement = { folderId: null, teamId: null };

const LOOK = buttonClassName({
  variant: 'ghost',
  size: 'sm',
  className: 'shrink-0 active:bg-slate-200/80 dark:active:bg-slate-700/80',
});

/** `touch`: a phone's sheet, a 44 by 44 px target. */
export function PanelUpload({ touch }: { touch: boolean }) {
  const { uploads, choose } = useFiles();
  if (!uploads) return null;
  return (
    <Tooltip label="Upload Files">
      <button
        type="button"
        aria-label="Upload Files"
        data-panel-upload=""
        onClick={() => choose(HOME_PLACE)}
        className={touch ? `${LOOK} min-h-11 min-w-11` : LOOK}
      >
        <UploadIcon size={14} />
      </button>
    </Tooltip>
  );
}
