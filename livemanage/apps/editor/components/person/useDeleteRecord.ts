'use client';

import type { RecordDTO } from '@livemanage/api-schema';
import { actionsIn } from '@livemanage/people';
import { useUndoableAction } from '@liveworkspace/ui/undo';
import { addedByAnother } from '@/lib/person/reading';
import { usePersonPage } from './context';

const WORDS = {
  action: 'Action',
  comment: 'Comment',
  journey: 'Journey',
  meeting: 'Meeting',
  performance: 'Performance entry',
} as const;

/** Deletes a record. It goes at once with Undo, unless it couldn't come back as it was: then it asks first. A performance
 *  entry never asks. */
export function useDeleteRecord(): (row: RecordDTO) => void {
  const { person, change, open, as } = usePersonPage();
  const offerUndo = useUndoableAction();
  return (row) => {
    // Added back, it is the reader's own: it would lose another author, and a comment its place in a review.
    const pinned = person.reviews.some((r) => r.content.pinned.includes(row.id));
    // A card on a board points at its action here.
    const sent = actionsIn(row.record).some((action) => action.sentTo);
    const { kind } = row.record;
    if (
      kind === 'catchup' ||
      (kind !== 'performance' && (sent || pinned || addedByAnother(row, as.who.name) !== null))
    )
      return open({ kind: 'delete-record', id: row.id });
    const word = WORDS[kind];
    void offerUndo({
      message: `${word} deleted`,
      act: async () => !!(await change('DELETE', `records/${row.id}`)),
      undo: async () => !!(await change('POST', 'records', { id: row.id, record: row.record })),
      undoLabel: `Undo deleting the ${word.toLowerCase()}`,
      undoFailed: `The ${word.toLowerCase()} couldn’t be put back. Try again in a moment.`,
    });
  };
}
