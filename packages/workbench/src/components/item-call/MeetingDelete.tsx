'use client';

// Delete Meeting, in an opened meeting's foot (liveworkspace/docs/specs/004-index/item-calls.md "Deleting a meeting",
// Work Tracker 2060): for an Editor of the item, a meeting that is over. It asks beside the button first, saying what
// goes for everyone and what stays, since nothing brings a meeting back. Its foot draws it only while the meeting is
// over, so a call that goes live again takes the button, and a question left open, away.
import { useRef, useState } from 'react';
import type { ItemMeeting } from '@liveworkspace/index-client';
import { ConfirmPopover, ToolFooterButton, TrashIcon } from '@liveworkspace/ui';
import { deleteMeetingQuestion } from './meeting-words';

export function MeetingDelete({
  meeting,
  noun,
  className,
  onDelete,
}: {
  meeting: ItemMeeting;
  // What the app calls the item: "diagram", "plan".
  noun: string;
  className: string;
  // Settles once the meeting is gone or the delete failed; it says how it went itself.
  onDelete: () => Promise<void>;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  // The button the question stands beside, while it is asked.
  const [asking, setAsking] = useState<HTMLElement | null>(null);
  const [deleting, setDeleting] = useState(false);
  return (
    <>
      <ToolFooterButton
        ref={ref}
        variant="secondary"
        data-meeting-delete=""
        className={className}
        busy={deleting}
        aria-haspopup="dialog"
        aria-expanded={asking !== null}
        onClick={() => setAsking(asking ? null : ref.current)}
      >
        {deleting ? null : <TrashIcon size={14} aria-hidden />}
        {deleting ? 'Deleting' : 'Delete Meeting'}
      </ToolFooterButton>
      {asking ? (
        <ConfirmPopover
          anchor={asking}
          message={deleteMeetingQuestion(meeting, noun)}
          confirmLabel="Delete"
          onCancel={() => setAsking(null)}
          onConfirm={() => {
            setAsking(null);
            setDeleting(true);
            // The question took the keyboard: back on the button while it works.
            asking.focus();
            void onDelete().finally(() => setDeleting(false));
          }}
        />
      ) : null}
    </>
  );
}
