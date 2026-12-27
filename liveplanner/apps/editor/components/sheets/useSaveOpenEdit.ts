'use client';

// A cell being typed in when its Sheet goes (docs/specs/029-sheets/sheet.md "Editing"): neither the page closing nor
// another tab opening blurs it as a press elsewhere on the grid would, so it is saved then, as Enter would save it.
// One that cannot be saved (a formula it can't read) is said when the tab changes; a page going has no one to tell.
import { useEffect } from 'react';
import { formatA1 } from '@liveplanner/sheets';
import { useCommitOnLeave } from '@liveworkspace/workbench/hooks/ui/useCommitOnLeave';
import { useLatest } from '@liveworkspace/workbench/hooks/ui/useLatest';
import type { SheetController } from './sheet-controller';
import type { SheetActions } from './useSheetActions';

export function useSaveOpenEdit(c: SheetController, actions: SheetActions): void {
  useCommitOnLeave(!!c.editing, () => void actions.commitEdit('none'));
  const latest = useLatest({ c, actions });
  useEffect(
    () => () => {
      const { c: last, actions: act } = latest.current;
      const edit = last.editing;
      // Nothing to save into once the Sheet itself was deleted.
      if (!edit || !last.store.sheet(last.sheet.id)) return;
      const saved = act.commitEdit('none');
      if (!saved.ok) last.toast(`${formatA1(edit.r, edit.c)} was not saved: ${saved.message}`);
    },
    [latest],
  );
}
