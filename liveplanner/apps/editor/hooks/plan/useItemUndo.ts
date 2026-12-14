'use client';

import { useCallback, useState } from 'react';
import { useLatest } from '@liveworkspace/workbench/hooks/ui/useLatest';
import {
  EMPTY_JOURNAL,
  journalAfterRedo,
  journalAfterUndo,
  journalDrop,
  journalLiveRedo,
  journalPush,
  journalRedoTarget,
  journalUndoTarget,
  type HistoryPosition,
  type ItemUndoStep,
} from './item-undo-journal';

export type UndoMark = { branch: number; total: number };

// Wraps the tab history's undo and redo so item changes take their turn in one timeline with
// canvas edits (docs/specs/026-plan/items.md "Undo"; ./item-undo-journal.ts says how).
export function useItemUndo(history: {
  depth: number;
  branch: number;
  futureLength: number;
  canUndo: boolean;
  canRedo: boolean;
  undo: () => void;
  redo: () => void;
  clearRedo: () => void;
}) {
  const [journal, setJournal] = useState(EMPTY_JOURNAL);
  const journalRef = useLatest(journal);
  const at: HistoryPosition = {
    depth: history.depth,
    branch: history.branch,
    futureLength: history.futureLength,
  };
  const atRef = useLatest(at);
  const { clearRedo } = history;

  // Records an item change made by this person. Its redo side is gone, the canvas's too.
  const push = useCallback(
    (step: ItemUndoStep) => {
      clearRedo();
      // The push lands on the branch clearRedo opens.
      const now = atRef.current;
      setJournal((j) => journalPush(j, step, { ...now, branch: now.branch + 1, futureLength: 0 }));
    },
    [clearRedo, atRef],
  );

  // Takes a step out as if it was never made (a new card closed untouched, journalDrop).
  const drop = useCallback(
    (step: ItemUndoStep) => {
      const next = journalDrop(journalRef.current, step);
      if (next === journalRef.current) return;
      journalRef.current = next;
      setJournal(next);
    },
    [journalRef],
  );

  const live = journalLiveRedo(journal, at);
  const itemUndo = journalUndoTarget(journal, at);
  const itemRedo = journalRedoTarget(live, at);

  const undo = () => {
    const j = journalRef.current;
    const step = journalUndoTarget(j, atRef.current);
    if (step) {
      step.undo();
      // Read at once by an undo called straight after this one (a Plan AI turn's Undo takes several steps in one go):
      // the state lands only at the next render, so without this the second call would take back the same step again.
      const next = journalAfterUndo(j, atRef.current);
      journalRef.current = next;
      setJournal(next);
      // Its canvas step goes back with it (a type change's filters, item-undo-journal.ts).
      if (step.canvas) history.undo();
      return;
    }
    if (history.canUndo) history.undo();
  };

  const redo = () => {
    const j = journalLiveRedo(journalRef.current, atRef.current);
    const step = journalRedoTarget(j, atRef.current);
    if (step) {
      if (step.canvas) history.redo();
      step.redo();
      const next = journalAfterRedo(j, atRef.current);
      journalRef.current = next;
      setJournal(next);
      return;
    }
    if (history.canRedo) history.redo();
  };

  // Where the one undo timeline stands (docs/specs/026-plan/plan-ai.md "The panel": a Plan AI turn's Undo): `branch`
  // rises with every new step, canvas or item, and `total` counts the steps undo can take. Two marks a few steps apart
  // say whether exactly those steps were added since, and none undone.
  const mark = useCallback(
    (): UndoMark => ({
      branch: atRef.current.branch,
      total: atRef.current.depth + journalRef.current.undo.length,
    }),
    [atRef, journalRef],
  );

  return {
    push,
    drop,
    mark,
    undo,
    redo,
    canUndo: history.canUndo || itemUndo !== null,
    canRedo: history.canRedo || itemRedo !== null,
  };
}
