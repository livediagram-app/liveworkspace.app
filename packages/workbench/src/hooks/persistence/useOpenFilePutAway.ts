'use client';

// The open file, archived or deleted elsewhere (liveworkspace/docs/specs/004-index/one-explorer.md "Archived from
// elsewhere while open" and "Put away while open in an embed"): the one rule (lib/archived.ts `putAwayAnswer`) for every
// editor, which passes only whether it is an embed. While `unavailable`, the editor leaves its room for good and its
// page shows the dead link's card in place of the file.
import { useCallback, useState } from 'react';
import type { App } from '@liveworkspace/index-client';
import { leaveArchivedElsewhere, putAwayAnswer, type ArchivedItem } from '../../lib/archived';

export type OpenFilePutAway = {
  /** An embed whose file was put away: nothing of the file may show. Never true in the full editor. */
  unavailable: boolean;
  /** The room said the file was archived. */
  archivedElsewhere: (item: ArchivedItem, inItsSpace: boolean) => void;
};

export function useOpenFilePutAway({
  app,
  embed,
  trashed,
}: {
  app: App;
  /** Shown inside another page, never a developer tool's workbench (lib/editor-surface.ts). */
  embed: boolean;
  /** The editor's own word that the file is in the Trash (its load, its room, or a refused save). */
  trashed: boolean;
}): OpenFilePutAway {
  const [archived, setArchived] = useState(false);
  const archivedElsewhere = useCallback(
    (item: ArchivedItem, inItsSpace: boolean) => {
      if (putAwayAnswer('archived', embed) === 'unavailable') setArchived(true);
      else leaveArchivedElsewhere(app, item, inItsSpace);
    },
    [app, embed],
  );
  return {
    unavailable: archived || (trashed && putAwayAnswer('trashed', embed) === 'unavailable'),
    archivedElsewhere,
  };
}
